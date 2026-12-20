// Webhook único para lo que llega de fuera de la app:
//   POST /ingest/ubicacion         ← OwnTracks (modo HTTP), en segundo plano
//   POST /ingest/pago                  ← MacroDroid / Atajos / script de Gmail
//   POST /ingest/reserva             ← Apps Script: reservas leídas del JSON-LD/Microdata de correos «Insieme» {id, reservas[]}, o {id, texto} → respaldo con Haiku (llm_reservas.js)
//   POST /ingest/compartir         ← Atajo de iPhone / share_target: {texto_o_url | imagen, ciudad?} → deja una sugerencia
// Secretos extra: el modelo (../_shared/modelo.js: MODELO_PROVEEDOR + su llave), OPCIONAL (/compartir con imagen y /reserva con {texto}; sin ella: modo sin llaves, nada da 500). /compartir llama a lugares/resolver con la llave de servicio
// y la cabecera x-ingest-rol (ver INTEGRACION en docs: lugares debe aceptar ese par).
// Autenticación (hallazgo A1): credencial hasheada con ALCANCE por ruta (rpc verificar_credencial): ubicacion→posicion, pago→pagos, reserva→reservas, compartir→compartir,
// calendario→calendario. El secreto va en la cabecera (Authorization: Bearer, x-insieme-credencial o Basic con el secreto de contraseña); solo el GET del calendario acepta ?t=.
// Desplegar con --no-verify-jwt.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { guardarReservas, reservaSinModelo, huellasLegadas, filaDeReserva, planCompartir, textoSugerencia, identificadoDe, cuerpoVision, nombreDeVision, validarPago, huellaPago, validarUbicacion, conexionActiva, urlCotizacion, validarCotizacion, construirIcs, MAX_LOTE_RESERVAS, resumenLote } from './logica.js';
import { extraerReservaConLlm } from './llm_reservas.js';
import { cuota, respuestaCuota, leerCuerpoAcotado, secretoDe, autenticarCredencial } from '../_shared/cuota.js';
import { cabecerasCors, origenesDeEntorno } from '../_shared/cors.js';
import { crearModelo, registroEnBitacora } from '../_shared/modelo.js';
import { leerViaje } from '../_shared/viaje.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
// Modelo intercambiable (../_shared/modelo.js). Anthropic sin SDK: la API de mensajes por fetch, como antes. En nivel gratis no sale ni el correo ni la imagen.
const modelo = crearModelo({ env: k => Deno.env.get(k), registrar: registroEnBitacora(sb, 'ingest') });
const ORIGENES = origenesDeEntorno(Deno.env.get('ORIGENES_PERMITIDOS')); // solo /compartir lo usa un navegador (share_target); el resto es servidor a servidor
// Tope de bytes por ruta (se lee por flujo y se corta al pasarlo). Aplicar además un límite previo en el gateway.
const MAX_CUERPO: Record<string, number> = { ubicacion: 20_000, pago: 20_000, reserva: 2_000_000, compartir: 12_000_000 }; // la imagen de /compartir llega en base64

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

// Calendario: GET /ingest/calendario?t=TOKEN → .ics para suscribirse desde Google Calendar (se refresca solo).
// Si cualquier lectura falla se responde 503: un calendario vacío con 200 se interpretaría como «retira todos los eventos».
async function calendario(rol: string) {
  const viajeP = leerViaje(sb).then(v => ({ v, error: null as unknown }), error => ({ v: null, error })); // fila única de public.viaje: el .ics no lleva fechas escritas en el código
  const [perfil, plan, hoteles, slots, lugares, viaje] = await Promise.all([
    sb.from('perfil').select('respuestas').eq('rol', rol).maybeSingle(), // idioma de cada quien; por defecto inglés
    sb.from('plan').select('id,d,h,dur_min,quien,txt,lugar').is('borrado', null),
    sb.from('hoteles').select('id,nombre,ciudad,direccion,desde,hasta').is('borrado', null),
    sb.from('slots').select('id,d,momento,h,reserva_hora,elegido,estado').in('estado', ['elegido', 'reservado']),
    sb.from('lugares').select('id,nombre'),
    viajeP,
  ]);
  if ([perfil, plan, hoteles, slots, lugares, viaje].some(r => r.error)) return new Response('calendar temporarily unavailable', { status: 503, headers: { 'retry-after': '300' } });
  const es = perfil.data?.respuestas?.idioma === 'es';
  const cuerpo = construirIcs({ plan: plan.data || [], hoteles: hoteles.data || [], slots: slots.data || [], lugares: lugares.data || [], rol, es, viaje: viaje.v });
  return new Response(cuerpo, { headers: { 'content-type': 'text/calendar; charset=utf-8' } });
}

const ALCANCE: Record<string, string> = { ubicacion: 'posicion', pago: 'pagos', reserva: 'reservas', compartir: 'compartir' };

async function manejar(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  const url = new URL(req.url);
  if (req.method === 'GET' && url.pathname.endsWith('/calendario')) {
    // Única ruta que acepta el secreto en la URL (Google Calendar no manda cabeceras). Alcance «calendario».
    const a = await autenticarCredencial(sb, url.searchParams.get('t') || secretoDe(req.headers), 'calendario');
    if (!a.rol) return json({ error: a.error }, a.status);
    const qc = respuestaCuota(await cuota(sb, 'calendario:' + a.rol, 120, 3600)); if (qc) return json({ error: qc.error }, qc.status);
    return calendario(a.rol);
  }
  if (req.method !== 'POST') return json({ ok: true });
  const tipo = url.pathname.split('/').pop() || '';
  const alcance = ALCANCE[tipo];
  if (!alcance) return json({ error: 'route' }, 404);
  if (url.searchParams.has('t')) return json({ error: 'secret_in_url' }, 400); // un POST no lleva el secreto en la URL (queda en los registros)
  // Primero se autentica (por alcance); el tope por minuto se cuenta DESPUÉS y por rol, así no se guarda nada de quien no entra.
  // [cierre A1] Esta verificación da el rol para la cuota; la ESCRITURA vuelve a verificar el mismo secreto dentro de su transacción
  // (ingresar_pago_verificado, ingresar_reservas_verificado, ingresar_posicion): una revocación entre las dos llamadas no deja escribir.
  const secreto = secretoDe(req.headers);
  const auth = await autenticarCredencial(sb, secreto, alcance);
  if (!auth.rol) return json({ error: auth.error }, auth.status);
  const m = { rol: auth.rol };
  const qi = respuestaCuota(await cuota(sb, 'ingest:' + m.rol, 60, 60)); if (qi) return json({ error: qi.error }, qi.status);
  const { texto: cuerpo, excedido } = await leerCuerpoAcotado(req, MAX_CUERPO[tipo] ?? 20_000);
  if (excedido || cuerpo === undefined) return json({ error: 'too_large' }, 413);
  let b: any = {}; try { b = JSON.parse(cuerpo); } catch { b = { texto: cuerpo }; }

  if (tipo === 'ubicacion') {
    if (b && typeof b === 'object' && b._type && b._type !== 'location') return json([]); // OwnTracks espera una lista
    const v = validarUbicacion(b, m.rol);
    if (v.sinHora) return json([]); // sin hora de captura no se guarda (ni se llama a la base); 200 [] para que OwnTracks no reintente
    if (!v.fila) return json({ error: v.error }, v.status);
    // Verificar y escribir en UNA transacción. La base descarta (sin error) una captura caducada, futura, vieja o sin consentimiento: 200 [].
    const { data: estado, error } = await sb.rpc('ingresar_posicion', { p_secreto: secreto, p_lat: v.fila.lat, p_lng: v.fila.lng, p_capturada_en: v.fila.capturada_en,
      p_precision_m: v.fila.precision_m, p_bateria: v.fila.bateria, p_etiqueta: null, p_fuente: 'owntracks' });
    if (error) return json({ error: 'could_not_save' }, 500);
    if (estado === 'credencial_invalida') return json({ error: 'credential' }, 401);
    return estado === 'guardado' || estado === 'descartado' ? json([]) : json({ error: 'could_not_save' }, 500);
  }

  if (tipo === 'pago') {
    // [ronda 5] Solo un cargo que cumple la gramática estricta se escribe en pagos. Todo lo demás (crédito posible, signo, moneda ambigua, varios importes,
    // sin verbo de cargo, fecha inválida…) va a por_confirmar con el recorte enmascarado: nunca se adivina y nada se descarta en silencio.
    const v = validarPago(b);
    if (!v.ok) return json({ error: v.error, descartado: true }, v.status); // 400/422: cuerpo sin nada que confirmar; el emisor no debe reintentar
    const { lectura } = v;
    // Comprobación temprana del consentimiento (evita cotizar para nada). La decisión DEFINITIVA la toma ingresar_pago, en la misma transacción que la escritura.
    const { data: pf, error: ePf } = await sb.from('perfil').select('respuestas').eq('rol', m.rol).maybeSingle();
    if (ePf) return json({ error: 'consent check failed' }, 503);
    if (!conexionActiva(pf?.respuestas, 'pagos')) return json({ error: 'connection_off', descartado: true }, 403); // el emisor no debe reintentar
    const huella = huellaPago(m.rol, v, cuerpo);
    let fila: Record<string, unknown>;
    if (lectura.estado === 'cargo') {
      // Lo que se guarda en `bruto` es solo lo extraído: nunca el cuerpo del aviso del banco.
      fila = { estado: 'cargo', fecha: v.fecha || new Date().toISOString(), monto: lectura.monto, moneda: lectura.moneda, monto_mxn: lectura.moneda === 'MXN' ? lectura.monto : null, comercio: lectura.comercio, fuente: v.fuente, pagado_por: m.rol, bruto: { id: v.id, fuente: v.fuente, monto: lectura.monto, moneda: lectura.moneda, comercio: lectura.comercio, fecha: v.fecha }, huella, huellas_legadas: huellasLegadas(m.rol, v) };
      // Conversión: base EUR, fecha efectiva en [gasto − 7 días, gasto] y tasa en ±25 % de la referencia fija. Fuera de eso queda pendiente (monto_eur null) y NO se escribe.
      let tc_eur: number | null = lectura.moneda === 'EUR' ? 1 : null, tc_fecha: string | null = null, conversion = lectura.moneda === 'EUR' ? 'eur' : 'pendiente', motivo: string | null = null;
      const diaGasto = String(fila.fecha).slice(0, 10);
      const urlTc = urlCotizacion(lectura.moneda, diaGasto, diaGasto);
      if (urlTc) {
        try { const rr = await fetch(urlTc, { signal: AbortSignal.timeout(6000) }); if (rr.ok) { const c = validarCotizacion(await rr.json(), lectura.moneda, diaGasto); if ('tc' in c) { tc_eur = c.tc; tc_fecha = c.fecha; conversion = 'bce'; } else motivo = c.pendiente; } else motivo = 'http_' + rr.status; } catch { motivo = 'sin_respuesta'; }
      }
      Object.assign(fila.bruto as Record<string, unknown>, { tc_fecha, conversion, ...(motivo ? { conversion_motivo: motivo } : {}) });
      Object.assign(fila, { tc_eur, monto_eur: tc_eur ? Math.round(lectura.monto / tc_eur * 100) / 100 : null });
    } else {
      fila = { estado: 'por_confirmar', huella, fuente: v.fuente, fecha: v.fecha, motivo: lectura.motivo, recorte: lectura.recorte, propuesta: lectura.propuesta ? { ...lectura.propuesta, fecha: v.fecha, fuente: v.fuente } : null };
    }
    const { data: estado, error } = await sb.rpc('ingresar_pago_verificado', { p_secreto: secreto, p_fila: fila }); // verifica y escribe en una transacción
    if (error) return json({ error: 'could_not_save' }, 503); // transitorio: el emisor reintenta
    if (estado === 'credencial_invalida') return json({ error: 'credential' }, 401); // revocada mientras se procesaba: no se escribió nada
    if (estado === 'connection_off') return json({ error: 'connection_off', descartado: true }, 403); // se apagó mientras se cotizaba
    if (!['guardado', 'repetido', 'posible_duplicado', 'por_confirmar'].includes(estado)) return json({ error: 'could_not_save' }, 503);
    // guardado:true = el servidor tomó el aviso bajo su custodia (como cargo o en «por confirmar»): el emisor no reintenta.
    return json({ ok: true, guardado: true, repetido: estado === 'repetido', estado: lectura.estado === 'cargo' ? (estado === 'posible_duplicado' ? 'posible_duplicado' : 'cargo') : 'por_confirmar', ...(v.leido || {}) });
  }

  if (tipo === 'reserva') {
    // Un lote demasiado grande se rechaza entero: el emisor lo parte en lotes de 20 (con `desde` = posición del primero) y confirma cada uno.
    if (Array.isArray(b.reservas) && b.reservas.length > MAX_LOTE_RESERVAS) return json({ error: 'too_many_reservations', max: MAX_LOTE_RESERVAS, descartado: true }, 422);
    const desde = b.desde == null ? 0 : b.desde;
    if (!Number.isInteger(desde) || desde < 0 || desde > 5000) return json({ error: 'bad_offset', descartado: true }, 422);
    let lista = Array.isArray(b.reservas) ? b.reservas : [];
    // Sin JSON-LD ni Microdata el script manda {id, texto}: respaldo con modelo (Haiku, esquema plano). Lo que propone va a por_confirmar, nunca directo a las tablas.
    if (!lista.length && typeof b.texto === 'string') {
      // MODO SIN LLAVES, nivel gratis o crédito agotado del principal: el correo NO va al modelo y queda «por confirmar» (sin_modelo) con su
      // recorte; el lote se da por listo (nada de 500 sin fin). El respaldo gratis nunca lee correos.
      const sinModelo = async () => {
        const g = await guardarReservas(sb, secreto, 'reservas', [reservaSinModelo(b.texto, m.rol, { mensajeId: typeof b.id === 'string' && b.id ? b.id.slice(0, 200) : null, indice: desde })]);
        if (g.credencial_invalida) return json({ error: 'credential' }, 401);
        if (g.error) return json({ error: 'could_not_save' }, 500);
        return json({ ok: true, guardado: true, sin_modelo: true, ...resumenLote(g.resultado as any[]), resultado: g.resultado });
      };
      if (!modelo || !modelo.permite('correo')) return await sinModelo();
      let agotado = false;
      const llamar = async (cuerpoLlm: any) => { try { return await modelo.mensajes(cuerpoLlm, { uso: 'correo', plazoMs: 25000 }); } catch (e) { if ((e as any)?.agotado) agotado = true; throw e; } };
      const ex = await extraerReservaConLlm(b.texto, llamar);
      if (agotado) return await sinModelo();
      if (ex.motivo === 'llm_unavailable') return json({ error: 'llm_unavailable' }, 503); // transitorio: se reintenta
      if (!ex.reservas.length) return json({ error: 'no reservations', motivo: ex.motivo, descartado: true }, 422); // el script lo deja en «revisar», visible
      lista = ex.reservas;
    }
    if (!lista.length || lista.some((c: unknown) => !c || typeof c !== 'object')) return json({ error: 'no reservations', descartado: true }, 422);
    const mensajeId = typeof b.id === 'string' && b.id ? b.id.slice(0, 200) : null;
    let viaje; try { viaje = await leerViaje(sb); } catch { return json({ error: 'could_not_save' }, 500); } // sin fila de viaje las reservas quedan «por confirmar» (viaje_no_cargado), no se descartan
    // [cierre A1] Todo el lote en UNA llamada que verifica la credencial y escribe en la misma transacción (misma operación que agente/correo):
    // guarda lo cierto, deja «por confirmar» lo demás y nunca funde dos reservas sin código. Un error deshace el lote entero: Apps Script lo reintenta.
    const g = await guardarReservas(sb, secreto, 'reservas', lista.map((c: unknown, i: number) => filaDeReserva(c, m.rol, { mensajeId, indice: desde + i, viaje })));
    if (g.credencial_invalida) return json({ error: 'credential' }, 401);
    if (g.error) return json({ error: 'could_not_save' }, 500);
    const resultado = g.resultado as unknown[];
    // [ronda 5] El lote está confirmado cuando CADA reserva quedó guardada, repetida (cierto), por confirmar (visible) o descartada con certeza (fuera del viaje).
    return json({ ok: true, guardado: true, ...resumenLote(resultado as any[]), resultado });
  }

  if (tipo === 'compartir') {
    const plan = planCompartir(b);
    if (plan.tipo === 'error') return json({ error: plan.motivo }, 422);
    let entrada = plan.tipo === 'resolver' ? plan.entrada : null, ciudad = b.ciudad || '', sinModelo = false;
    if (plan.tipo === 'imagen') {
      if (!modelo || !modelo.permite('imagen')) sinModelo = true; // MODO SIN LLAVES o nivel gratis: la imagen no sale; queda la sugerencia «captura de pantalla» para completarla a mano
      else try {
        const v = nombreDeVision(await modelo.mensajes(cuerpoVision(plan.imagen), { uso: 'imagen', plazoMs: 25000 }));
        if (v) { entrada = v.nombre; ciudad = ciudad || v.ciudad || ''; }
      } catch (e) { if ((e as any)?.agotado) sinModelo = true; /* si no, queda sin lugar */ }
    }
    // Resolver: lugares/resolver identifica al llamador por JWT de la app; aquí va con la llave de servicio y el rol de la credencial.
    let resuelto: any = null, via = 'ninguna';
    if (entrada) {
      try {
        const r = await fetch(Deno.env.get('SUPABASE_URL') + '/functions/v1/lugares/resolver', { method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), 'x-ingest-rol': m.rol }, signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ texto_o_url: entrada, ciudad, idioma: b.idioma || 'es' }) });
        if (r.ok) { resuelto = await r.json(); via = resuelto?.via || 'texto'; }
      } catch { /* sigue como sugerencia cruda */ }
    }
    const planTexto = resuelto ? null : (plan.tipo === 'imagen' ? { tipo: 'resolver', entrada: entrada || 'captura de pantalla' } : plan);
    const txt = textoSugerencia({ resuelto, entrada, plan: planTexto });
    if (!txt) return json({ error: 'empty' }, 422);
    // El place_id va en su columna; el texto ya no lo lleva. Dos lugares homónimos con distinto place_id son dos sugerencias: la deduplicación incluye el place_id.
    const placeId = typeof resuelto?.place_id === 'string' && resuelto.place_id ? resuelto.place_id : null;
    let qr = sb.from('sugerencias').select('id').eq('txt', txt).gte('creado', new Date(Date.now() - 3600e3).toISOString());
    qr = placeId ? qr.eq('place_id', placeId) : qr.is('place_id', null);
    const reciente = await qr.limit(1);
    if (!reciente.data?.length) {
      // Si la migración aún no creó la columna (42703), se reintenta sin ella y el id vuelve al texto para no perderlo.
      let { error } = await sb.from('sugerencias').insert({ txt, origen: 'compartir:' + m.rol, ...(placeId ? { place_id: placeId } : {}) });
      if (error && placeId && (error.code === '42703' || error.code === 'PGRST204')) {
        ({ error } = await sb.from('sugerencias').insert({ txt: textoSugerencia({ resuelto, entrada, plan: planTexto, conId: true }), origen: 'compartir:' + m.rol }));
      }
      if (error) return json({ error: 'could_not_save' }, 503); // sin detalle interno; el atajo reintenta
    }
    return json({ ok: true, sugerencia: txt, identificado: identificadoDe(resuelto), via, ...(sinModelo ? { sin_modelo: true } : {}) });
  }
  return json({ error: 'route' }, 404);
}

// CORS solo para el POST de «Compartir» desde un navegador (también en errores); calendario y webhooks no lo necesitan (ni su preflight).
Deno.serve(async req => {
  let r: Response;
  try { r = await manejar(req); } catch (e) { console.error('ingest', e); r = json({ error: 'internal' }, 500); }
  if (new URL(req.url).pathname.endsWith('/compartir')) for (const [k, v] of Object.entries(cabecerasCors(req, { permitidos: ORIGENES }))) r.headers.set(k, v);
  return r;
});
