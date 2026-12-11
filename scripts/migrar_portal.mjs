#!/usr/bin/env node
// Migra el portal (artifact de Claude) y la comida verificada a las tablas de Supabase.
// Los datos viven solo en datos/ (fuera de git); este script no lleva ninguno.
//
//   node scripts/migrar_portal.mjs --destino local            carga en la base local (Docker)
//   node scripts/migrar_portal.mjs --destino local --dry-run  solo resumen
//   node scripts/migrar_portal.mjs --destino remoto           dry-run (resumen), no escribe
//   node scripts/migrar_portal.mjs --destino remoto --confirmo-organizador --aplicar   carga real (solo con OK del organizador)
//
// Conexión: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del entorno o de .env (fuera de git).
// Idempotente: ids deterministas (uuid v5 de la clave natural o el id del portal) y upsert por id.
// Plan, tareas, slots y candidatas se insertan con ignore-duplicates (no pisan lo que ya editaron ellos);
// lugares y evidencias se refrescan (merge). Nunca imprime datos personales: solo conteos e ids.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATOS = path.join(RAIZ, 'datos');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const valor = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };

// ---------- utilidades ----------
const leer = (f) => JSON.parse(fs.readFileSync(path.join(DATOS, f), 'utf8'));
const uuid = (clave) => {
  const h = crypto.createHash('sha1').update('italia2027:' + clave).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
};
const quitaAcentos = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const PARASITAS = new Set(['trattoria', 'ristorante', 'osteria', 'pizzeria', 'hosteria', 'hostaria', 'antica', 'antico', 'la', 'il', 'l', 'lo', 'da', 'al', 'dal', 'di', 'e', 'de', 'dei', 'del', 'della', 'delle', 'the', 'salumeria', 'con', 'cucina', 'caffe', 'bar', 'cantina', 'puestos', 'trattoria']);
const tokens = (nombre) => quitaAcentos(nombre).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter((t) => t && !PARASITAS.has(t));
const clave = (nombre) => tokens(nombre).sort().join(' ');
const ciudadDeDia = (d) => d <= 6 ? 'Roma' : d <= 9 ? 'Nápoles' : d <= 13 ? 'Florencia' : d <= 15 ? 'Siena' : 'Venecia';
const aFecha = (s) => { // '2026-11' -> '2026-11-01'
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3] || '01'}`;
};
const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6 };
const caducidad = (txt, verificadoISO) => {
  const m = /([a-záéíóú]+)\s+(\d{4})/i.exec(String(txt || ''));
  let c = '2027-04-30T00:00:00Z';
  if (m && MESES[quitaAcentos(m[1]).toLowerCase()]) c = `${m[2]}-${String(MESES[quitaAcentos(m[1]).toLowerCase()]).padStart(2, '0')}-01T00:00:00Z`;
  if (!(new Date(c) > new Date(verificadoISO))) c = new Date(new Date(verificadoISO).getTime() + 30 * 864e5).toISOString();
  return c;
};
const tipoFuente = (url) => {
  const h = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  return /michelin|gambero|scattidigusto|happycow|tripadvisor|google|dissapore|timeout|theworlds50best|mesprestiges|tasteatlas|linkiesta|merian|olivemagazine|culturetrip|romeing|insidehook|easyjet|roamandthrive|eater|thefork|slowfood|osm|openstreetmap/.test(h) ? 'resena' : 'web_oficial';
};
const minutos = (s) => { const m = /^(?:(\d+)\s*h)?\s*(?:(\d+))?$/.exec(String(s || '').trim()); if (!m || (!m[1] && !m[2])) return null; return (+m[1] || 0) * 60 + (+m[2] || 0); };
const enumReserva = (t) => {
  const s = quitaAcentos(t).toLowerCase().trim();
  if (/^no acepta|no acepta/.test(s)) return 'no_acepta';
  if (/^(obligatori|imprescindible|necesaria)/.test(s)) return 'obligatoria';
  if (/^(recomendad|muy recomendad|reservar|si, por web|posible)/.test(s)) return 'recomendada';
  if (/^(no hace falta|no\b|sin reserva|mostrador)/.test(s)) return 'no_hace_falta';
  return null;
};
const partes = (...a) => a.filter(Boolean).join(' · ') || null;

// ---------- lectura ----------
const portal = (n) => leer(`portal_${n}.json`);
const plan0 = portal('plan'), food0 = portal('food'), todo0 = portal('todo');
const gastos0 = portal('gastos'), pos0 = portal('pos');
const verificadas = [...leer('comida_verificada_sur.json'), ...leer('comida_verificada_norte.json')];
const porDia = [...leer('comida_por_dia_sur.json'), ...leer('comida_por_dia_norte.json')];

const sinTabla = [];
const aviso = (m) => sinTabla.push(m);

// ---------- lugares verificados ----------
const lugares = new Map(); // id -> fila
const evidencias = [];
const alias = new Map();   // clave de nombre -> id canónico
const idsVerificados = new Set();

for (const v of verificadas) {
  const id = v.id; idsVerificados.add(id);
  const hf = 'verificado' in v ? (v.verificado ? aFecha(v.verificado) : null) : aFecha(v.horario?.fecha_fuente);
  lugares.set(id, {
    id, nombre: v.nombre, tipo: 'comida', ciudad: v.ciudad, barrio: v.zona || null,
    lat: v.lat ?? null, lng: v.lng ?? null, para: 'juntos',
    el: v.plato_osv?.nombre ?? null, ella: v.plato_lau?.nombre ?? null,
    eur: v.precio_pp_eur != null ? String(v.precio_pp_eur) : null,
    horario: null, reserva: enumReserva(v.reserva), antelacion_dias: null, canal: null,
    google: null, google_n: null,
    guia: (v.aval || []).map((a) => `${a.guia}${a.anio ? ' ' + a.anio : ''}`).join('; ') || null,
    veredicto: null,
    tanque: v.pecera?.valor === 'no' && ['foto', 'resena', 'llamada'].includes(v.pecera?.base) ? false : v.pecera?.valor === 'si' ? true : null,
    fuente: v.horario?.fuente_url || 'comida_verificada', verificado: hf, top: false,
    nota: partes(v.por_que, v.auditoria && `Auditoría 8-dic: ${v.auditoria}`, v.ojo && `Ojo: ${v.ojo}`, v.notas, v.riesgo_dias && `Riesgo: ${JSON.stringify(v.riesgo_dias)}`, v.precio_nota, v.nota_fuentes),
    web: null, origen_dato: 'verificada',
  });
  alias.set(clave(v.nombre), id);
  const ev = (campo, valorJ, fragmento, url, tipo, fecha) => {
    const verif = new Date((aFecha(fecha) || '2026-12-09') + 'T00:00:00Z').toISOString();
    if (!fragmento || !String(fragmento).trim() || !url) { aviso(`evidencia ${id}:${campo} omitida (sin fragmento o sin URL)`); return; }
    evidencias.push({
      id: uuid(`ev:${id}:${campo}:${evidencias.length && evidencias.filter((e) => e.lugar_id === id && e.campo === campo).length}`),
      lugar_id: id, campo, valor: valorJ, fragmento: String(fragmento).slice(0, 600), fuente_url: url,
      tipo_fuente: tipo, verificado: verif, caduca: caducidad(v.verificar_antes, verif),
    });
  };
  if (v.plato_osv) ev('plato_osv', { nombre: v.plato_osv.nombre }, v.plato_osv.nombre, v.plato_osv.fuente_url, tipoFuente(v.plato_osv.fuente_url), v.plato_osv.fecha_fuente);
  if (v.plato_lau) ev('plato_lau', { nombre: v.plato_lau.nombre }, v.plato_lau.nombre, v.plato_lau.fuente_url, tipoFuente(v.plato_lau.fuente_url), v.plato_lau.fecha_fuente);
  if (v.pecera) ev('alerta:pecera', { valor: v.pecera.valor, base: v.pecera.base }, v.pecera.evidencia, v.pecera.fuente_url, v.pecera.base !== 'inferido' ? tipoFuente(v.pecera.fuente_url) : null, v.horario?.fecha_fuente);
  if (v.horario) ev('horario', { texto: v.horario.texto, dias_cerrado: v.horario.dias_cerrado, cierres_servicio: v.horario.cierres_servicio ?? [], ...(v.horario.franjas ? { franjas: v.horario.franjas } : {}), dias_abierto_viaje: v.dias_abierto_viaje ?? null }, v.horario.texto, v.horario.fuente_url, tipoFuente(v.horario.fuente_url), v.horario.fecha_fuente);
  (v.aval || []).forEach((a) => ev('aval', { guia: a.guia, distincion: a.distincion, anio: a.anio }, a.distincion, a.url, tipoFuente(a.url), '2026-12-09'));
  if (v.reserva) ev('reserva_ventana', { texto: v.reserva }, v.reserva, v.horario?.fuente_url, tipoFuente(v.horario?.fuente_url), v.horario?.fecha_fuente);
  ev('confianza', { confianza: v.confianza, verificar_antes: v.verificar_antes ?? null, dias: v.dias, comidas: v.comidas, dias_abierto_viaje: v.dias_abierto_viaje ?? null }, `Confianza ${v.confianza}; verificar antes de ${v.verificar_antes || 'abril 2027'}`, v.horario?.fuente_url || v.plato_osv?.fuente_url, null, v.horario?.fecha_fuente);
}

// ---------- lugares del portal (sin verificar) ----------
const TRAMPAS = ['sorbillo lungomare', 'antico vinaio'];
const excluidas = [];
const esTrampa = (f) => { const n = quitaAcentos(f.data.n).toLowerCase().replace(/[^a-z0-9 ]/g, ' '); return TRAMPAS.some((t) => n.includes(t)) && !n.includes('san gimignano'); };
const aliasPortal = new Map(); // id del portal -> id canónico
let fusionados = 0;
for (const f of food0) {
  const x = f.data;
  if (esTrampa(f)) { excluidas.push(f.id); continue; }
  const k = clave(x.n);
  let canon = alias.get(k);
  if (canon) {
    fusionados++;
    const l = lugares.get(canon);
    if (l.origen_dato === 'portal' && l.para !== (x.para || 'juntos')) l.para = 'juntos';
    aliasPortal.set(f.id, canon); continue;
  }
  const d = x.d ?? null;
  const tipoPortal = quitaAcentos(x.tipo || '').toLowerCase();
  const tipo = x.slot === 'bar' ? 'bar' : /helado/.test(tipoPortal) ? 'helado' : (x.slot === 'desayuno' || /desayuno|cafe/.test(tipoPortal)) ? 'cafe' : 'comida';
  lugares.set(f.id, {
    id: f.id, nombre: x.n, tipo, ciudad: x.city || (d ? ciudadDeDia(d) : null), barrio: x.barrio || x.near || null,
    lat: x.lat ?? null, lng: x.lng ?? null, para: x.para || 'juntos',
    el: x.el ?? null, ella: x.ella ?? null, eur: x.eur ?? null,
    horario: null, reserva: null, antelacion_dias: null, canal: null, google: null, google_n: null,
    guia: x.tipo || null, veredicto: null, tanque: null,
    fuente: 'portal:sin_verificar', verificado: null, top: !!x.top,
    nota: partes('SIN VERIFICAR (portal)', x.hours && `Horario (portal): ${x.hours}`, x.nota),
    web: x.url || null, origen_dato: 'portal',
  });
  alias.set(k, f.id); aliasPortal.set(f.id, f.id);
}
// Ola 4 (comer2) · tipo de local de OpenStreetMap (datos/tipo_local_osm.json, lo deriva scripts/derivar_tipo_local.py): evidencia `tipo_local` para el bar/café (no es almuerzo ni cena) y,
// cuando OSM dice cocina 100 % vegetariana/vegana (diet:vegan=only) o local de paso (fast_food), la pecera por tipo de local. Solo lugares del portal sin verificar.
const TIPO_OSM = fs.existsSync(path.join(DATOS, 'tipo_local_osm.json')) ? leer('tipo_local_osm.json') : [];
for (const t of TIPO_OSM) {
  const l = lugares.get(t.id); if (!l || l.origen_dato !== 'portal') continue;
  const url = `https://www.openstreetmap.org/${t.osm}`, verif = '2026-12-09T00:00:00.000Z', caduca = '2027-04-30T00:00:00Z';
  const base = { lugar_id: t.id, fuente_url: url, tipo_fuente: 'resena', verificado: verif, caduca };
  evidencias.push({ id: uuid(`ev:${t.id}:tipo_local:0`), ...base, campo: 'tipo_local', valor: { fuente: 'osm', osm: t.osm, amenity: t.amenity, cocina: t.cocina, veg: t.veg, vegan: t.vegan }, fragmento: `OpenStreetMap ${t.osm}: amenity=${t.amenity}${t.cocina ? ', cuisine=' + t.cocina : ''}${t.vegan ? ', diet:vegan=' + t.vegan : ''}${t.veg ? ', diet:vegetarian=' + t.veg : ''}` });
  if (t.base) {
    evidencias.push({ id: uuid(`ev:${t.id}:alerta:pecera:0`), ...base, campo: 'alerta:pecera', valor: { valor: 'no', base: t.base }, fragmento: t.base === 'tipo_local' ? `OpenStreetMap ${t.osm}: cocina 100 % vegetariana o vegana (diet:vegan=${t.vegan}, diet:vegetarian=${t.veg}): no hay mariscos vivos que mantener.` : `OpenStreetMap ${t.osm}: amenity=${t.amenity} (local de paso o mostrador): una pecera no tiene sentido.` });
    if (t.base === 'tipo_local') l.tanque = false;
  }
}
const idCanon = (id) => idsVerificados.has(id) ? id : (aliasPortal.get(id) || id);

// ---------- slots y candidatas ----------
const slots = new Map(); const cands = new Map();
const MOMENTO = { almuerzo: 'comida', cena: 'cena', ahora: 'aperitivo', comida: 'comida', desayuno: 'desayuno', aperitivo: 'aperitivo' };
const slotId = (d, m) => `d${String(d).padStart(2, '0')}-${m}`;
const agregaCand = (d, m, lugarId) => {
  if (!lugares.has(lugarId)) { aviso(`candidata ${slotId(d, m)} -> ${lugarId}: lugar inexistente`); return; }
  const sid = slotId(d, m);
  if (!slots.has(sid)) slots.set(sid, { id: sid, d, momento: m, h: null, ancla: false, estado: 'abierto', elegido: null });
  cands.set(`${sid}|${lugarId}`, { slot_id: sid, lugar_id: lugarId, propuesta_por: null });
};
// `ahora` (comer rápido a cualquier hora) NO crea slots ni candidatas: queda solo como lugar con evidencia 'confianza' (comidas incl. 'ahora' y dias_abierto_viaje).
for (const p of porDia) for (const k of ['almuerzo', 'cena']) for (const lid of p[k] || []) agregaCand(p.d, MOMENTO[k], lid);
for (const f of food0) {
  if (excluidas.includes(f.id) || f.data.d == null || !MOMENTO[f.data.slot]) continue;
  agregaCand(f.data.d, MOMENTO[f.data.slot], idCanon(f.id));
}

// ---------- plan ----------
const porNombre = new Map(); // para ligar plan.place con lugares por nombre
for (const l of lugares.values()) porNombre.set(clave(l.nombre), l.id);
const plan = plan0.map((r) => {
  const x = r.data; const k = clave(x.place || '');
  const lid = k && porNombre.has(k) ? porNombre.get(k) : null;
  const obl = /obligatori|^s[ií]\b|reserva|one-access/i.test(x.book || '');
  return {
    id: uuid(`plan:${r.id}`), d: x.d, h: x.h, dur_min: minutos(x.dur), quien: x.who === 'ambos' || x.who === 'osv' || x.who === 'lau' ? x.who : 'ambos',
    txt: x.txt, lugar_id: lid, lugar: x.place || null, lat: x.lat ?? null, lng: x.lng ?? null,
    boleto_obligatorio: obl, reservado: null, compra_antes: null,
    alerta: x.alert || null, nota: partes(x.note, x.book && `Boleto: ${x.book}`, x.hours && `Horario: ${x.hours}`),
    origen: 'portal', ingesta_clave: `portal:${r.id}`,
  };
});
const planNoUsado = new Set(); plan0.forEach((r) => Object.keys(r.data).forEach((c) => { if (!['d', 'h', 'dur', 'who', 'txt', 'place', 'lat', 'lng', 'alert', 'note', 'book', 'hours'].includes(c)) planNoUsado.add(c); }));

// ---------- tareas ----------
const tareas = todo0.map((r) => ({ id: uuid(`tarea:${r.id}`), txt: r.data.txt, dueno: 'ambos', fecha: null, hecho: !!r.data.done, regla: null, origen: 'portal' }));
if (todo0.length) aviso('tareas: el orden `o` del portal y su dueño no tienen columna (dueno=ambos, fecha=null)');

// ---------- sin tabla / vacíos ----------
aviso('hoteles: el portal no trae hoteles (solo la tarea t02 con ciudades y fechas); tabla sin filas, falta nombre, dirección y confirmación');
aviso('traslados: el portal no trae filas; los trenes y vuelos viven como texto en plan (Leonardo Express, Roma–Nápoles, Siena–Venecia, vuelos)');
if (!gastos0.length) aviso('pagos: la colección gastos del portal está vacía (0 filas)');
if (!pos0.length) aviso('posiciones: la colección pos del portal está vacía (0 filas)');
aviso('acuerdos, votos, perfil, presupuesto: no existen en el portal; quedan vacíos');
aviso(`lugares sin día en el portal (${[...lugares.values()].filter((l) => l.origen_dato === 'portal' && !food0.find((f) => f.id === l.id)?.data.d).length}): entran como lugar, sin slot ni candidata`);
if (planNoUsado.size) aviso(`plan: campos sin columna propia: ${[...planNoUsado].join(',')}`);
aviso('plan: `book` y `hours` del portal se guardan dentro de plan.nota (no hay columnas); boleto_obligatorio se deduce de `book`');
aviso('lugares verificados: dias, comidas, dias_abierto_viaje, confianza, verificar_antes y reserva textual van como evidencias (campo confianza, horario, reserva_ventana); lugares.horario (jsonb por día) queda null');
aviso('comida_por_dia: la lista `ahora` no crea slots ni candidatas (la app la filtra por día y cercanía desde evidencias.confianza: comidas y dias_abierto_viaje); `riesgos` y `pendiente`/`nota` por día no tienen tabla');

// ---------- salida de filas ----------
const FILAS = {
  lugares: [...lugares.values()].map(({ origen_dato, ...r }) => r),
  evidencias,
  slots: [...slots.values()],
  candidatas: [...cands.values()],
  plan,
  tareas,
};
const MODO = {
  lugares: ['id', 'merge-duplicates'], evidencias: ['id', 'merge-duplicates'],
  slots: ['id', 'ignore-duplicates'], candidatas: ['slot_id,lugar_id', 'ignore-duplicates'],
  plan: ['id', 'ignore-duplicates'], tareas: ['id', 'ignore-duplicates'],
};
const ORDEN = ['lugares', 'evidencias', 'slots', 'candidatas', 'plan', 'tareas'];

const resumen = {
  fuentes: { plan: plan0.length, food: food0.length, todo: todo0.length, gastos: gastos0.length, pos: pos0.length, verificadas: verificadas.length },
  filas: Object.fromEntries(ORDEN.map((t) => [t, FILAS[t].length])),
  lugares: { verificados: [...lugares.values()].filter((l) => l.origen_dato === 'verificada').length, sin_verificar: [...lugares.values()].filter((l) => l.origen_dato === 'portal').length, fusionados_con_otro: fusionados },
  excluidos_trampa: excluidas, sin_tabla: sinTabla,
};

// ---------- modo --sql: un archivo transaccional para aplicar con el CLI (sin llave de servicio) ----------
// Esquema de la base real (columna:tipo). Solo se escribe en columnas que existan aquí; el resto se omite y se avisa.
const REAL = {
  lugares: 'id:text nombre:text tipo:text ciudad:text barrio:text lat:float8 lng:float8 para:text el:text ella:text eur:text horario:jsonb reserva:text antelacion_dias:int canal:text google:numeric google_n:int guia:text veredicto:text tanque:bool fuente:text verificado:date top:bool nota:text borrado:timestamptz editado_por:text precio_nivel:text web:text tel:text maps_url:text reservable:bool foto_url:text foto_credito:text',
  evidencias: 'id:uuid lugar_id:text campo:text valor:jsonb fragmento:text fuente_url:text tipo_fuente:text verificado:timestamptz caduca:timestamptz',
  slots: 'id:text d:int momento:text h:text ancla:bool estado:text elegido:text reserva_hora:text reserva_pax:int reserva_conf:text reserva_nombre:text decidido_por:text desbloqueo:jsonb',
  candidatas: 'slot_id:text lugar_id:text propuesta_por:text',
  plan: 'id:uuid d:int h:text dur_min:int quien:text txt:text lugar_id:text lugar:text lat:float8 lng:float8 boleto_obligatorio:bool reservado:text compra_antes:date alerta:text nota:text borrado:timestamptz origen:text propuesta_por:text ingesta_clave:text',
  tareas: 'id:uuid txt:text dueno:text fecha:date hecho:bool regla:text origen:text borrado:timestamptz',
};
const CLAVE_SQL = { lugares: 'id', evidencias: 'id', slots: 'id', candidatas: 'slot_id, lugar_id', plan: 'id', tareas: 'id' };
const ACTUALIZA = new Set(['lugares', 'evidencias']);
const lit = (v, tipo) => {
  if (v === null || v === undefined) return 'null';
  if (tipo === 'bool') return v ? 'true' : 'false';
  if (['int', 'float8', 'numeric'].includes(tipo)) return String(Number(v));
  const t = typeof v === 'string' ? v : JSON.stringify(v);
  let tag = 'q'; while (t.includes(`$${tag}$`) || t.endsWith(`$${tag}`)) tag += 'q';
  return `$${tag}$${t}$${tag}$` + (['jsonb', 'uuid', 'date', 'timestamptz'].includes(tipo) ? `::${tipo}` : '');
};
// --json-todo <archivo>: vuelca las filas (lugares, evidencias, slots, candidatas, plan, tareas) como JSON, para analizar o probar sin base.
if (valor('--json-todo')) { fs.writeFileSync(path.resolve(valor('--json-todo')), JSON.stringify(FILAS)); console.log(JSON.stringify(resumen.filas)); process.exit(0); }
if (valor('--sql')) {
  const archivo = path.resolve(valor('--sql'));
  if (archivo.startsWith(RAIZ)) { console.error('El SQL lleva datos personales: escríbelo fuera del repo (scratchpad).'); process.exit(2); }
  const ensayo = flag('--ensayo'); const omitidas = [];
  const out = ['-- Generado por migrar_portal.mjs --sql. Lleva datos personales: NO subir al repo.', 'begin;'];
  for (const t of ORDEN) {
    const tipos = Object.fromEntries(REAL[t].split(' ').map((c) => c.split(':')));
    const usadas = [...new Set(FILAS[t].flatMap((r) => Object.keys(r)))];
    const cols = usadas.filter((c) => tipos[c]);
    usadas.filter((c) => !tipos[c]).forEach((c) => omitidas.push(`${t}.${c}`));
    if (!FILAS[t].length) continue;
    const vals = FILAS[t].map((r) => '(' + cols.map((c) => lit(r[c], tipos[c])).join(', ') + ')');
    const accion = ACTUALIZA.has(t) ? `do update set ${cols.filter((c) => !CLAVE_SQL[t].split(', ').includes(c)).map((c) => `${c} = excluded.${c}`).join(', ')}` : 'do nothing';
    out.push(`insert into public.${t} (${cols.join(', ')}) values\n${vals.join(',\n')}\non conflict ${ACTUALIZA.has(t) ? `(${CLAVE_SQL[t]}) ` : ''}${accion};`);
  }
  if (ensayo) out.push("select 'conteos' as tabla, " + ORDEN.map((t) => `(select count(*) from public.${t}) as ${t}`).join(', ') + ';');
  out.push(ensayo ? 'rollback;' : 'commit;');
  fs.writeFileSync(archivo, out.join('\n') + '\n', { mode: 0o600 });
  console.log(JSON.stringify({ sql: archivo, modo: ensayo ? 'ensayo (rollback)' : 'carga (commit)', esperado_en_tablas_vacias: resumen.filas, columnas_omitidas: omitidas }, null, 1));
  process.exit(0);
}

// ---------- destino ----------
const destino = valor('--destino');
if (!['local', 'remoto'].includes(destino)) { console.error('Uso: --destino local|remoto  [--dry-run] [--confirmo-organizador --aplicar]'); process.exit(2); }
if (destino === 'remoto' && !flag('--confirmo-organizador')) { console.error('Remoto exige --confirmo-organizador (OK de Teo). Nada se escribió.'); process.exit(2); }
const aplicar = destino === 'local' ? !flag('--dry-run') : (flag('--confirmo-organizador') && flag('--aplicar'));

if (flag('--json-filas')) { process.stdout.write(JSON.stringify(Object.fromEntries(ORDEN.map((t) => [t, FILAS[t].map((r) => r.id ?? `${r.slot_id}|${r.lugar_id}`)])))); process.exit(0); }

const env = { ...Object.fromEntries((fs.existsSync(path.join(RAIZ, '.env')) ? fs.readFileSync(path.join(RAIZ, '.env'), 'utf8') : '').split('\n').map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')])), ...process.env };
const URL_ = (env.SUPABASE_URL || (destino === 'local' ? 'http://127.0.0.1:54321' : '')).replace(/\/$/, '');
const KEY = env.SUPABASE_SERVICE_ROLE_KEY || '';
const esLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(URL_);
if (aplicar || destino === 'remoto') {
  if (destino === 'local' && !esLocal) { console.error('--destino local pero SUPABASE_URL no es local. Nada se escribió.'); process.exit(2); }
  if (destino === 'remoto' && esLocal) { console.error('--destino remoto pero SUPABASE_URL es local. Nada se escribió.'); process.exit(2); }
  if (aplicar && (!URL_ || !KEY)) { console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (entorno o .env fuera de git).'); process.exit(2); }
}

const subir = async (tabla, filas) => {
  const [conflicto, modo] = MODO[tabla]; let n = 0;
  for (let i = 0; i < filas.length; i += 100) {
    const lote = filas.slice(i, i + 100);
    const r = await fetch(`${URL_}/rest/v1/${tabla}?on_conflict=${conflicto}`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: `resolution=${modo},return=minimal` },
      body: JSON.stringify(lote),
    });
    if (!r.ok) { console.error(`ERROR ${tabla} (lote ${i}): HTTP ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(1); }
    n += lote.length;
  }
  return n;
};

const salida = { destino, modo: aplicar ? 'aplicado' : 'dry-run', ...resumen };
if (aplicar) { salida.enviadas = {}; for (const t of ORDEN) salida.enviadas[t] = await subir(t, FILAS[t]); }
console.log(JSON.stringify(salida, null, 1));
