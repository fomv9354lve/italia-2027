// Ronda de app.js del 9-dic (docs/RONDA_APP_2026-12-09.md). Cada caso se escribió antes del arreglo y falló primero.
// Cubre la lógica pura (cola por identidad, rondas de voto, comida con evidencia, conexiones, bandeja) y guardias del
// código fuente (contrato nuevo del servidor, privacidad del paquete, módulos conectados). Uso: node scripts/prueba_ronda_app.mjs → «ok N»
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const leer = r => readFileSync(resolve(raiz, r), 'utf8');
let n = 0; const fallas = [];
const ok = async (nombre, f) => { try { await f(); n++; } catch (e) { fallas.push(nombre); console.error('✗ ' + nombre + '\n  ' + String(e.message).split('\n')[0]); } };

const { crearOutbox, almacenMemoria } = await import('../web/offline/outbox.js');
const reloj = () => { const q = []; return { q, set: (f, ms) => (q.push({ f, ms }), q.length), clear: () => { } }; };
// Servidor simulado: una tabla de pagos con llave id (upsert idempotente), votos_enviados con llave única y RPC.
function servidor() {
  const pagos = new Map(), enviados = new Set(), log = [];
  let red = true;
  const res = x => Promise.resolve(x);
  const sb = jwt => ({
    from: t => ({
      upsert: (f, o) => { log.push({ jwt, op: 'upsert', t, f }); if (!red) return Promise.reject(new TypeError('Failed to fetch')); if (t === 'pagos') pagos.set(f.id, { ...f, quien: jwt }); return res({ error: null, status: 201 }); },
      insert: f => { log.push({ jwt, op: 'insert', t, f }); if (!red) return Promise.reject(new TypeError('Failed to fetch')); const k = f.slot_id + '|' + f.rol; if (enviados.has(k)) return res({ error: { code: '23505', message: 'duplicate key value violates unique constraint "votos_enviados_pkey"' }, status: 409 }); enviados.add(k); return res({ error: null, status: 201 }); },
      update: r => ({ eq: () => res({ error: null }) }), delete: () => ({ match: () => res({ error: null }) }),
    }),
    rpc: (fn, args) => { log.push({ jwt, op: 'rpc', fn, args }); if (!red) return Promise.reject(new TypeError('Failed to fetch')); if (fn === 'elegir_slot' && args.p_slot === 'ya') return res({ error: { code: 'P0001', message: 'Este slot ya está decidido: hay que reabrirlo entre los dos' }, data: null }); return res({ error: null, data: { ok: true } }); },
  });
  return { pagos, enviados, log, sb, red: v => { red = v; } };
}

// ---------- A6. Cola por identidad ----------
await ok('A6: un pago de A sin señal no lo envía B con su sesión; vuelve A y llega una sola vez (A→B→A)', async () => {
  const S = servidor(), alm = almacenMemoria();
  S.red(false);
  const A1 = crearOutbox({ almacen: alm, dueno: 'uid-A', enLinea: () => true, reloj: reloj() });
  const p = await A1.encolar('pagos', { monto: 12, moneda: 'CAD', pagado_por: 'osv' });
  await A1.vaciar(S.sb('A')); assert.equal(await A1.pendientes(), 1);
  A1.detener(); // salir de la sesión: se detienen los reintentos
  S.red(true);
  const B = crearOutbox({ almacen: alm, dueno: 'uid-B', enLinea: () => true, reloj: reloj() });
  assert.equal(await B.pendientes(), 0, 'B no ve lo de A');
  await B.vaciar(S.sb('B')); assert.equal(S.pagos.size, 0, 'B no envía lo de A');
  assert.deepEqual(await B.huerfanos(), [], 'lo de A tiene dueño: no es huérfano para B');
  B.detener();
  const A2 = crearOutbox({ almacen: alm, dueno: 'uid-A', enLinea: () => true, reloj: reloj() });
  assert.equal(await A2.pendientes(), 1);
  await A2.vaciar(S.sb('A')); await A2.vaciar(S.sb('A'));
  assert.equal(S.pagos.size, 1); assert.equal(S.pagos.get(p.fila.id).quien, 'A'); assert.equal(await A2.pendientes(), 0);
});
await ok('A6: cada entrada lleva su dueño; detener() apaga el reintento programado y vaciar() ya no envía', async () => {
  const S = servidor(), rl = reloj(); S.red(false);
  const A = crearOutbox({ almacen: almacenMemoria(), dueno: 'uid-A', enLinea: () => true, reloj: rl });
  await A.encolar('pagos', { monto: 1 }); await A.vaciar(S.sb('A'));
  assert.equal((await A.lista())[0].dueno, 'uid-A');
  assert.equal(rl.q.length, 1, 'hay un reintento programado'); A.detener(); S.red(true);
  rl.q[0].f(); await new Promise(s => setTimeout(s, 5));
  assert.equal(S.pagos.size, 0, 'tras salir no se reintenta');
  const r = await A.vaciar(S.sb('A')); assert.equal(r.enviados, 0);
});
await ok('A6: entradas sin dueño (cola vieja) no se asignan solas: se listan como huérfanas y solo se adoptan a pedido', async () => {
  const S = servidor(), alm = almacenMemoria();
  const viejo = crearOutbox({ almacen: alm, enLinea: () => true, reloj: reloj() });
  await viejo.encolar('pagos', { monto: 3 });
  const A = crearOutbox({ almacen: alm, dueno: 'uid-A', enLinea: () => true, reloj: reloj() });
  assert.equal(await A.pendientes(), 0); await A.vaciar(S.sb('A')); assert.equal(S.pagos.size, 0);
  assert.equal((await A.huerfanos()).length, 1);
  await A.adoptarHuerfanos(); assert.equal(await A.pendientes(), 1); await A.vaciar(S.sb('A')); assert.equal(S.pagos.size, 1);
  const alm2 = almacenMemoria(); const v2 = crearOutbox({ almacen: alm2, enLinea: () => true, reloj: reloj() }); await v2.encolar('pagos', { monto: 4 });
  const B = crearOutbox({ almacen: alm2, dueno: 'uid-B', enLinea: () => true, reloj: reloj() }); await B.descartarHuerfanos();
  assert.equal((await B.huerfanos()).length, 0);
});
// ---------- A3. Envío con insert simple; A4. RPC en la cola ----------
await ok('A3: enviar el voto es un insert simple; si el reintento choca con la llave (23505) cuenta como hecho', async () => {
  const S = servidor(); const A = crearOutbox({ almacen: almacenMemoria(), dueno: 'u', enLinea: () => true, reloj: reloj() });
  await A.encolar('votos_enviados', { slot_id: 's1', rol: 'osv' }, null, { insertar: true });
  await A.encolar('votos_enviados', { slot_id: 's1', rol: 'osv' }, null, { insertar: true });
  const r = await A.vaciar(S.sb('A'));
  assert.equal(r.fallidos, 0); assert.equal(await A.pendientes(), 0);
  assert.ok(S.log.filter(x => x.t === 'votos_enviados').every(x => x.op === 'insert'), 'sin upsert');
  assert.equal(S.log[0].f.id, undefined, 'sin id inventado');
});
await ok('A4: elegir/reabrir/reservar/aprobar van por RPC en la cola; «ya está decidido» cuenta como hecho', async () => {
  const S = servidor(); const A = crearOutbox({ almacen: almacenMemoria(), dueno: 'u', enLinea: () => true, reloj: reloj() });
  await A.encolar('elegir_slot', { p_slot: 'ya', p_lugar: 'x' }, null, { rpc: true, hechoSi: 'ya está decidido' });
  await A.encolar('aprobar_acuerdo', { p_id: 'veto', p_acepto: true }, null, { rpc: true });
  const r = await A.vaciar(S.sb('A'));
  assert.equal(r.fallidos, 0); assert.equal(r.enviados, 2);
  assert.deepEqual(S.log.map(x => x.fn), ['elegir_slot', 'aprobar_acuerdo']);
});

// ---------- A3. Rondas ----------
const R = await import('../web/reglas.js');
R.configurarFechas({ inicio: '2029-09-03', fin: '2029-09-18' }); // en la app las fija la fila del viaje (Supabase)
await ok('A3: deRondaVigente deja solo votos y envíos de la ronda vigente de cada slot (sin ronda = 1)', () => {
  const slots = [{ id: 's1', ronda: 2 }, { id: 's2' }];
  const votos = [{ slot_id: 's1', lugar_id: 'a', rol: 'osv', ronda: 1 }, { slot_id: 's1', lugar_id: 'a', rol: 'osv', ronda: 2 }, { slot_id: 's2', lugar_id: 'b', rol: 'lau' }, { slot_id: 's2', lugar_id: 'b', rol: 'lau', ronda: 2 }];
  assert.deepEqual(R.deRondaVigente(votos, slots).map(v => v.ronda ?? 1), [2, 1]);
});
await ok('B1: sin nombres de pila incrustados: nombre() sale de los miembros y hay respaldo neutro', () => {
  R.setIdioma('es'); assert.doesNotMatch(R.nombre('osv') + R.nombre('lau'), new RegExp(['Os' + 'valdo', 'La' + 'u', 'Os' + 'v'].join('|')));
  R.NOMBRES.osv = 'Teo'; assert.equal(R.nombre('osv'), 'Teo'); delete R.NOMBRES.osv;
});
await ok('F: diaLargo a media frase va en minúscula en español', () => {
  R.setIdioma('es'); assert.equal(R.diaLargo(3, true), 'lunes 3 de septiembre'); assert.equal(R.diaLargo(3), 'Lunes 3 de septiembre');
  R.setIdioma('en'); assert.equal(R.diaLargo(3, true), 'Monday, September 3');
});

// ---------- D. Comer con evidencia ----------
const C = await import('../web/comer.js');
const LUG = [
  { id: 'a', nombre: 'Uno', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47, nota: 'Ojo: el fritto lleva anchoas.' },
  { id: 'b', nombre: 'Dos', tipo: 'comida', ciudad: 'Roma', lat: 41.95, lng: 12.5 },
  { id: 'c', nombre: 'Tres', tipo: 'comida', ciudad: 'Roma', lat: 41.901, lng: 12.471 },
  { id: 'z', nombre: 'Lejos', tipo: 'comida', ciudad: 'Venecia', lat: 45.4, lng: 12.3 },
];
const ev = (lugar_id, campo, valor, extra = {}) => ({ lugar_id, campo, valor, fragmento: 'x', fuente_url: 'https://e.it/' + lugar_id, verificado: '2026-12-01T00:00:00Z', ...extra });
const EVS = [
  ev('a', 'plato_lau', { nombre: 'Cacio e pepe (evitar la parmigiana: lleva guanciale)' }), ev('a', 'plato_osv', { nombre: 'Abbacchio' }),
  ev('a', 'alerta:pecera', { valor: 'no', base: 'foto' }), ev('a', 'horario', { texto: '12:30-15:00', dias_cerrado: [0], dias_abierto_viaje: [3, 4] }),
  ev('a', 'aval', { guia: 'Gambero Rosso', distincion: 'Tre Gamberi', anio: 2026 }), ev('a', 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'], dias_abierto_viaje: [3, 4] }),
  ev('b', 'plato_lau', { nombre: 'Gnocchi' }), ev('b', 'plato_osv', { nombre: 'Bistecca' }), ev('b', 'alerta:pecera', { valor: 'no', base: 'inferido' }),
  ev('b', 'confianza', { confianza: 'media', comidas: ['cena'], dias_abierto_viaje: [3] }),
  ev('c', 'plato_osv', { nombre: 'Carbonara' }), ev('c', 'confianza', { confianza: 'alta', comidas: ['almuerzo'], dias_abierto_viaje: [4] }),
];
await ok('D: por día y comida, primero lo que cumple a los dos (plato de ella y de él con fuente, abierto); la evidencia retirada (alerta:pecera) se ignora', () => {
  const r = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: 3, ciudad: 'Roma' });
  assert.deepEqual(r.almuerzo.map(o => o.id), ['a']);
  assert.deepEqual(r.cena.map(o => o.id), ['a', 'b']);
  // v52: b ya no queda fuera de «los dos» por la evidencia retirada; a va primero por confianza.
  const a = r.cena[0]; assert.equal(a.cumple, true); assert.equal(r.cena[1].cumple, true); assert.ok(!('pecera' in a) && !('peceraBase' in a));
  assert.equal(C.fichaComida({ id: 'q', nombre: 'Q' }, [ev('q', 'alerta:pecera', { valor: 'si', base: 'foto' })]).sinVerificar, true, 'solo con la evidencia retirada el lugar sigue sin verificar');
  assert.equal(a.horario.fuente, 'https://e.it/a'); assert.equal(a.horario.fecha, '2026-12-01'); assert.equal(a.aval[0].guia, 'Gambero Rosso');
});
await ok('D: el día que cierra no sale (c solo abre el 4); otra ciudad no sale; orden estable sin barajar', () => {
  const r1 = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: 3, ciudad: 'Roma' }), r2 = C.opcionesComida({ lugares: [...LUG].reverse(), evidencias: [...EVS].reverse(), d: 3, ciudad: 'Roma' });
  assert.ok(!r1.almuerzo.some(o => o.id === 'c' || o.id === 'z'));
  assert.deepEqual(r1.cena.map(o => o.id), r2.cena.map(o => o.id));
});
await ok('D: «ahora» filtra por abierto ese día; primero lo que cumple a los dos y luego la cercanía', () => {
  const r = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: 4, ciudad: 'Roma', pos: { lat: 41.9011, lng: 12.4711 } });
  assert.deepEqual(r.ahora.map(o => o.id), ['a', 'c']); assert.ok(r.ahora[1].m < r.ahora[0].m, 'c está más cerca, pero a cumple a los dos');
});
await ok('D: avisos de la carta tal cual (anchoa, guanciale, lardo, jamón), de los platos y de la nota', () => {
  const a = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: 3, ciudad: 'Roma' }).cena[0];
  assert.ok(a.avisos.some(t => t.includes('lleva guanciale'))); assert.ok(a.avisos.some(t => t.includes('lleva anchoas')));
});
await ok('D: el HTML dice «Sirve para los dos» sin mencionar peceras, el horario con fuente y fecha, y «revisar de nuevo en abril» (ola 4: una vez, arriba)', () => {
  R.setIdioma('es');
  const r = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: 3, ciudad: 'Roma' });
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' }, hoy: false });
  assert.doesNotMatch(h, /pecera|tanque|seafood tank|live seafood|mariscos vivos/i);
  for (const t of ['Sirve para los dos', 'Plato para cada uno: sí', 'Fuente', '1 de diciembre de 2026', 'Revisar de nuevo en abril', 'Para Mia', 'Para Teo', 'Gambero Rosso']) assert.ok(h.includes(t), t);
  assert.doesNotMatch(h, /<script|javascript:/);
});

// ---------- A2. Conexiones ----------
const K = await import('../web/conexiones.js');
await ok('A2: solo el calendario lleva ?t=; las demás se configuran con cabecera', () => {
  assert.deepEqual(K.ALCANCES, ['calendario', 'posicion', 'pagos', 'reservas', 'compartir', 'agente']);
  const base = 'https://x.supabase.co';
  assert.match(K.ligaDe('calendario', 'ins_calendario_abc', base), /\/functions\/v1\/ingest\/calendario\?t=ins_calendario_abc$/);
  for (const a of ['posicion', 'pagos', 'reservas', 'compartir', 'agente']) assert.doesNotMatch(K.ligaDe(a, 'ins_x', base), /\?t=|ins_x/);
  R.setIdioma('es'); const h = K.conexionesHTML({ lista: [{ alcance: 'pagos', pista: 'ab12', creada: '2026-12-09T10:00:00Z', usada: null, revocada: null }], nuevo: { alcance: 'posicion', secreto: 'ins_posicion_SECRETO' }, base });
  assert.ok(h.includes('ins_posicion_SECRETO') && /OwnTracks/.test(h) && /Authorization: Bearer/.test(h) && h.includes('ab12'));
});
// ---------- E. Bandeja ----------
const Bj = await import('../web/bandeja.js');
await ok('E: bandeja «por confirmar» (contrato de la ronda 5): pago editable, reserva completable, duplicado lado a lado', () => {
  R.setIdioma('es');
  const filas = [
    { id: 'p1', tipo: 'pago', motivo: 'Monto ambiguo', recorte: 'cargo de 23,50', propuesta: { monto: 23.5, moneda: 'EUR', comercio: 'Bar' }, creado: '2026-12-09T10:00:00Z', estado: 'pendiente' },
    { id: 'r1', tipo: 'reserva', motivo: 'Falta la hora', propuesta: { tabla: 'traslados', fila: { de: 'A', a: 'B', d: 7 } }, creado: '2026-12-09T09:00:00Z', estado: 'pendiente' },
    { id: 'd1', tipo: 'posible_duplicado', motivo: 'Se parece a otro', propuesta: { fila: { nombre: 'Hotel X', desde: 3 } }, ref_tabla: 'hoteles', ref_id: 'h9', creado: '2026-12-08T09:00:00Z', estado: 'pendiente' },
    { id: 'z9', tipo: 'pago', motivo: 'ya resuelto', estado: 'confirmado' }];
  const h = Bj.bandejaHTML(filas, { buscar: (t, id) => t === 'hoteles' && id === 'h9' ? { nombre: 'Hotel X viejo', desde: 3 } : null });
  for (const t of ['Por confirmar', 'Monto ambiguo', 'cargo de 23,50', 'name="monto"', 'name="moneda"', 'name="codigo"', 'Nuevo', 'Ya estaba', 'Hotel X viejo', 'data-accion="confirmar"', 'data-accion="descartar"']) assert.ok(h.includes(t), t);
  assert.ok(!h.includes('ya resuelto'), 'solo pendientes');
  assert.deepEqual(Bj.datosDe(filas[0], { monto: '30', moneda: 'USD' }).datos, { monto: 30, moneda: 'USD', comercio: 'Bar' });
  assert.ok(Bj.datosDe(filas[0], { monto: '0', moneda: 'EUR' }).error);
  assert.deepEqual(Bj.datosDe(filas[1], { d: '7', h: '09:15', codigo: 'PNR1' }).datos, { tabla: 'traslados', fila: { de: 'A', a: 'B', d: 7, sale: '09:15', boleto: 'PNR1' } });
  assert.equal(Bj.bandejaHTML([]), '');
});
await ok('E: reserva «sin_modelo» (propuesta null): se captura completa desde el recorte', () => {
  R.setIdioma('es');
  const x = { id: 's1', tipo: 'reserva', motivo: 'sin_modelo', recorte: 'Trenitalia 7 may 09:15 Roma-Firenze PNR ABC', propuesta: null, estado: 'pendiente', creado: '2026-12-09T10:00:00Z' };
  const h = Bj.bandejaHTML([x]);
  for (const t of ['Trenitalia 7 may', 'name="tabla"', 'name="texto"', 'name="de"', 'name="a"', 'name="d"', 'name="hasta"', 'name="h"', 'name="codigo"', 'name="ciudad"']) assert.ok(h.includes(t), t);
  assert.deepEqual(Bj.datosDe(x, { tabla: 'traslados', de: 'Roma', a: 'Firenze', d: '7', h: '09:15', codigo: 'ABC' }).datos, { tabla: 'traslados', fila: { de: 'Roma', a: 'Firenze', d: 7, sale: '09:15', boleto: 'ABC' } });
  assert.deepEqual(Bj.datosDe(x, { tabla: 'hoteles', texto: 'Hotel Y', ciudad: 'Roma', d: '3', hasta: '7', codigo: 'H1' }).datos, { tabla: 'hoteles', fila: { nombre: 'Hotel Y', ciudad: 'Roma', desde: 3, hasta: 7, confirmacion: 'H1' } });
  assert.deepEqual(Bj.datosDe(x, { tabla: 'plan', texto: 'Cena', d: '4', h: '20:30' }).datos, { tabla: 'plan', fila: { txt: 'Cena', d: 4, h: '20:30', quien: 'ambos' } });
  assert.ok(Bj.datosDe(x, { tabla: 'traslados', de: 'Roma', d: '7' }).error, 'falta el destino');
  assert.ok(Bj.datosDe(x, { tabla: 'hoteles', texto: 'H', ciudad: 'Roma', d: '7', hasta: '7' }).error, 'salida después de la entrada');
});
await ok('E: pago con conversión pendiente no se suma como 0 ni con el tipo de cambio del día', () => {
  const ps = [{ id: 'a', monto: 10, moneda: 'EUR', monto_eur: 10, reparto: 'mitad', pagado_por: 'osv' },
    { id: 'b', monto: 100, moneda: 'USD', monto_eur: null, bruto: { conversion: 'pendiente' }, reparto: 'mitad', pagado_por: 'osv' }];
  const r = R.saldo(ps, { r: { USD: 1.1 } });
  assert.equal(r.gastado, 10); assert.deepEqual(r.sinTC.map(p => p.id), ['b']); assert.equal(R.conversionPendiente(ps[1]), true);
});
await ok('E: citas del Concierge («cita, no verificado», agrupadas por tema); solo dato_proveedor se afirma', () => {
  R.setIdioma('es');
  const lugares = [{ id: 'q', nombre: 'Q', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.5 }];
  const evidencias = [
    { lugar_id: 'q', campo: 'horario', valor: { tipo: 'cita', texto: 'Abre a las 19' }, fragmento: 'abre a las 19:00', fuente_url: 'https://e.it/m', verificado: '2026-12-08T00:00:00Z' },
    { lugar_id: 'q', campo: 'horario', valor: { tipo: 'cita' }, fragmento: 'cierra lunes', fuente_url: 'https://e.it/n', verificado: '2026-12-07T00:00:00Z' },
    { lugar_id: 'q', campo: 'plato_lau', valor: { tipo: 'dato_proveedor', nombre: 'Cacio e pepe' }, fragmento: 'Cacio', fuente_url: 'https://e.it/c', verificado: '2026-12-01T00:00:00Z' }];
  const r = C.opcionesComida({ lugares, evidencias, d: 6, ciudad: 'Roma' }), f = r.todos[0];
  assert.equal(f.horario, null, 'una cita no se presenta como horario');
  assert.equal(f.ella.texto, 'Cacio e pepe');
  const h = C.comerHTML(r, { nombres: { osv: 'Teo', lau: 'Mia' } });
  for (const t of ['cita, no verificado', 'abre a las 19:00', 'https://e.it/m', 'cierra lunes', '8 de diciembre de 2026']) assert.ok(h.includes(t), t);
});

// ---------- Guardias del código fuente ----------
const app = leer('web/app.js'), sw = leer('web/sw.js'), html = leer('web/index.html');
await ok('A1: vincular_miembro tras el login; nada de mi_token ni token_ingesta en el cliente', () => {
  assert.match(app, /rpc\('vincular_miembro'\)/); assert.doesNotMatch(app, /mi_token|token_ingesta|\.update\(\{ user_id/);
});
await ok('A2: credenciales por alcance (emitir, listar, revocar); el secreto no va a localStorage', () => {
  for (const f of ['emitir_credencial', 'mis_credenciales', 'revocar_credencial']) assert.match(app, new RegExp(`rpc\\('${f}'`));
  assert.doesNotMatch(app, /localStorage[^\n;]*(SECRETO|secreto)/);
});
await ok('A3/A4: votos con ronda; nada de escribir slots, acuerdos, aprobaciones ni candidatas a mano; RPC para decidir', () => {
  assert.match(app, /'slot_id,lugar_id,rol,ronda'/);
  assert.doesNotMatch(app, /escribe\('(slots|acuerdos|aprobaciones)'/); assert.doesNotMatch(app, /borra\('candidatas'/);
  for (const f of ['elegir_slot', 'reabrir_slot', 'reservar_slot', 'aprobar_acuerdo']) assert.match(app, new RegExp(`'${f}'`));
  assert.match(app, /insertar: true/); assert.match(app, /ignorar: true/);
});
await ok('A5: la posición lleva capturada_en de la lectura del GPS', () => { assert.match(app, /capturada_en: new Date\(p\.timestamp\)\.toISOString\(\)/); });
await ok('A6: la cola se abre con el dueño ya resuelto y se detiene al salir', () => {
  assert.match(app, /iniciarOutbox\([^)]*UID\)/); assert.match(app, /OUTBOX\.detener\(\)|detenerCola\(\)/);
  const ini = app.slice(app.indexOf('(async function inicio()'), app.indexOf('const esFalloDeRedAuth'));
  assert.doesNotMatch(ini.replace(/if \(DEMO\) \{[\s\S]*?return;\n  \}/, ''), /iniciarOutbox\(\)/, 'no se abre antes de la identidad');
});
await ok('B: sin nombres de pila reales en web/', () => {
  const malos = []; const andar = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) andar(p); else if (/\.(js|mjs|css|html|json|webmanifest|svg|md)$/.test(f) && new RegExp('\\b(' + ['Os' + 'valdo', 'La' + 'ura', 'La' + 'u', 'Os' + 'v'].join('|') + ')\\b').test(readFileSync(p, 'utf8'))) malos.push(p.slice(raiz.length + 1)); } };
  andar(resolve(raiz, 'web')); assert.deepEqual(malos, []);
});
await ok('B: la app no lee ../datos/ salvo el transporte (público); la demo vive en web/ y el SW no precachea datos privados', () => {
  const datos = [...app.matchAll(/\.\.\/datos\/([a-z_]+\.json)/g)].map(m => m[1]); assert.deepEqual([...new Set(datos)].sort(), ['transporte_oficial.json']); // Road to 9: entradas y estaciones viajan como módulo (web/datos_publicos.js), porque de datos/ solo se publica el transporte
  assert.doesNotMatch(leer('web/recos.js'), /\.\.\/datos\//); assert.doesNotMatch(sw, /recomendaciones|demo\.json/);
  assert.ok(existsSync(resolve(raiz, 'web/muestra.js'))); assert.doesNotMatch(leer('web/muestra.js'), /Hotel (Raphael|Santa Maria|Palazzo)|@|2027-05/); // JSON no entra al paquete: la muestra es un módulo
});
await ok('C: módulos conectados, en index.html y en BASE del SW (versión nueva)', () => {
  for (const m of ['compromiso', 'reencuentro', 'boletos', 'sigue']) { assert.match(html, new RegExp(`${m}\\.css`)); assert.match(app, new RegExp(`from '\\./${m}_ui\\.js'`)); }
  const v = +sw.match(/const V = 'it27-v(\d+)'/)[1]; assert.ok(v >= 40);
  for (const f of ['compromiso_ui.js', 'reencuentro_ui.js', 'boletos_ui.js', 'sigue_ui.js', 'motor/compromiso.js', 'motor/reencuentro.js', 'offline/boletos.js', 'comer.js', 'conexiones.js', 'bandeja.js', 'muestra.js', 'compromiso.css', 'reencuentro.css', 'boletos.css', 'sigue.css', 'icono-192.png', 'icono-512.png'])
    assert.ok(sw.includes(`'./${f}'`) && existsSync(resolve(raiz, 'web', f)), f);
  assert.match(app, /cerrarBoletos\(\)/);
});
await ok('P2 turno de empate: decide quien NO decidió el último empate en el TIEMPO (decidido_en), no el último del itinerario', () => {
  // Codex 9-dic: Mia resolvió el empate del día 10; luego Teo resolvió uno del día 5. El siguiente empate (día 4) le toca a Mia.
  const s = [{ id: 'd10-cena', d: 10, momento: 'cena', decidido_por: 'lau', decidido_en: '2026-12-01T10:00:00Z' },
    { id: 'd05-cena', d: 5, momento: 'cena', decidido_por: 'osv', decidido_en: '2026-12-02T10:00:00Z' }];
  assert.equal(R.turnoEmpate(s), 'lau');
  assert.equal(R.turnoEmpate([s[1], s[0]]), 'lau', 'no depende del orden del arreglo');
  // sin decidido_en (filas viejas) se usa el orden del viaje, como antes
  assert.equal(R.turnoEmpate([{ id: 'a', d: 3, momento: 'cena', decidido_por: 'lau' }, { id: 'b', d: 9, momento: 'comida', decidido_por: 'osv' }]), 'lau');
  // Road to 9 (S03.1): sin historia y sin primer turno acordado por los dos no decide nadie; con el acuerdo registrado, decide quien se acordó.
  assert.equal(R.turnoEmpate([]), null); assert.equal(R.turnoEmpate([], 'lau'), 'lau'); assert.equal(R.turnoEmpate([], 'osv'), 'osv');
  // una fila con decidido_en gana sobre las que no lo tienen (es más reciente que cualquier decisión vieja)
  assert.equal(R.turnoEmpate([{ id: 'a', d: 3, momento: 'cena', decidido_por: 'lau', decidido_en: '2026-12-03T00:00:00Z' }, { id: 'b', d: 9, momento: 'cena', decidido_por: 'osv' }]), 'osv');
});
await ok('Sin llaves: el asistente se oculta si no está disponible (nunca un botón muerto); estimados con «aprox.»; OSM sin calificación', () => {
  assert.match(app, /disponible === false/); assert.match(app, /function pintarAsistente/);
  assert.match(app, /ASIS_OFF/); assert.match(app, /aprox\./);
  assert.match(app, /fuente !== 'osm'/);
});
await ok('F: Supabase en pausa no se confunde con «sin señal»', () => {
  assert.match(app, /export const servidorEnPausa|const servidorEnPausa/); assert.match(app, /540/);
  assert.match(app, /tr\('Server paused/);
});
await ok('F: PKCE, persistencia, iconos PNG y apple-touch-icon', () => {
  assert.match(app, /flowType: 'pkce'/); assert.match(app, /storage\?\.persist|storage\.persist/);
  assert.match(html, /apple-touch-icon" href="marca\/app-icon-180\.png"/); assert.match(leer('web/manifest.webmanifest'), /app-icon-512\.png/);
});

console.log(fallas.length ? `FALLAN ${fallas.length}; ok ${n}` : `ok ${n}`);
if (fallas.length) process.exitCode = 1;
