// v53 · OBS: filtro de privacidad (20 casos hostiles), límites y no-bucle del registro de errores. Correr: node scripts/prueba_v53_obs.mjs
import assert from 'node:assert/strict';
import { filtrarMensaje, familiaNavegador, sistemaDe, archivoDe, origenDePila, crearRegistro, superficieDe, estadoHTML } from '../web/errores.js';
let n = 0; const ok = () => { n++; };
// Llave de ejemplo pública, armada por partes para que ningún buscador de secretos la confunda con una real.
const JWT = ['ey'+'JhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', 'ey'+'JzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4ifQ', 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'].join('.');
// [entrada, [lo que NO debe quedar]]
const hostiles = [
  ['Falló para teo.perez@ejemplo.com al guardar', ['teo.perez', '@ejemplo']],
  ['Cannot read properties of undefined (reading "Mia Rossi")', ['Mia', 'Rossi']],
  ["No se pudo guardar 'Cena con Mia en Trastevere'", ['Mia', 'Trastevere']],
  ['Falló «Hotel Teo y Mia»: sin cupo', ['Hotel', 'Teo']],
  ['Importe inválido: €1,250.50 en la fila', ['1,250', '250.50']],
  ['Pagó 45.80 EUR a la trattoria', ['45.80']],
  ['Total 300 euros pendiente', ['300']],
  ['Coordenadas 41.902782, 12.496366 fuera de rango', ['41.9027', '12.4963']],
  ['lat=-33.8688 lng=151.2093', ['33.8688', '151.2093']],
  [`Auth falló con ${JWT}`, ['eyJ', 'SflKxw']],
  ['Bearer abcdefghijklmnopqrstuvwxyz0123456789', ['abcdefghij']],
  ['apikey sb_publishable_AbCdEfGhIjKlMnOpQrStUv fallo', ['AbCdEfGh']],
  ['Fila 3f2b8c1e-9d4a-4e7b-8a21-5c6d7e8f9a0b no existe', ['3f2b8c1e', '9d4a']],
  ['GET https://x.supabase.co/rest/v1/plan?select=*&txt=eq.Cena%20Mia falló', ['supabase.co', 'select=', 'Mia']],
  ['Teléfono +39 06 1234 5678 inválido', ['1234', '5678']],
  ['Texto escrito: `Comprar boletos para Mia` rechazado', ['Mia', 'boletos']],
  ['Error con "comilla que nunca cierra Teo Rossi vive en Calle 5', ['Teo', 'Rossi', 'Calle']],
  ["Unexpected token ' en el plan de Mia", ['Mia']],
  ['Fecha 2032-05-04 reserva 98765432', ['2032', '98765432', '05-04']],
  ['Dos “nombres” ‘Teo’ y «Mia» juntos con a@x.com', ['nombres', 'Teo', 'Mia', 'a@x']],
];
assert.equal(hostiles.length, 20); ok();
for (const [e, prohibidos] of hostiles) {
  const s = filtrarMensaje(e);
  for (const p of prohibidos) assert.ok(!s.includes(p), `se coló «${p}» en «${s}» (de «${e}»)`);
  assert.ok(s.length <= 200); ok();
}
// Lo normal sobrevive
assert.equal(filtrarMensaje("Cannot read properties of undefined (reading 'x')"), 'Cannot read properties of undefined (reading [texto])'); ok();
assert.match(filtrarMensaje("TypeError: can't access property, x is undefined"), /can't access property/); ok();
assert.ok(filtrarMensaje('a'.repeat(5000).replace(/a{10}/g, 'ab cd ef ')).length <= 200); ok();
assert.equal(filtrarMensaje(null), ''); assert.equal(filtrarMensaje(undefined), ''); ok();
// Navegador y sistema: familia, no user agent
const UA_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const UA_AND = 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
assert.equal(familiaNavegador(UA_IOS), 'Safari'); assert.equal(sistemaDe(UA_IOS), 'iOS'); ok();
assert.equal(familiaNavegador(UA_AND), 'Chrome'); assert.equal(sistemaDe(UA_AND), 'Android'); ok();
assert.equal(familiaNavegador('x'), 'otro'); ok();
// Archivo y línea
assert.equal(archivoDe('https://ejemplo.test/app.js?x=Mia&k=1#z'), 'app.js'); assert.equal(archivoDe(''), null); ok();
assert.deepEqual(origenDePila('Error: x\n    at f (https://ejemplo.test/web/outbox.js:120:15)'), { archivo: 'outbox.js', linea: 120 }); ok();
assert.deepEqual(origenDePila('f@https://e.test/app.js:7:3'), { archivo: 'app.js', linea: 7 }); ok();
assert.equal(superficieDe('cuenta', 'docs'), 'cuenta:docs'); assert.equal(superficieDe('Cena con Mia'), 'otra'); ok();

// ---- Núcleo: límites, firma, copia en el teléfono y envío único ----
const mk = (extra = {}) => {
  let guardado = [], t = 1e12, rol = 'osv', puede = true, linea = true; const enviados = []; let enviarRes = true;
  const reg = crearRegistro({ leer: () => guardado, guardar: l => { guardado = l; }, enLinea: () => linea, ahora: () => t,
    contexto: () => ({ version: 'it27-v53', superficie: 'dia', rol, puedeEnviar: puede, ua: UA_AND }),
    enviar: async filas => { enviados.push(filas); return enviarRes; }, ...extra });
  return { reg, get guardado() { return guardado; }, enviados, set: o => { if ('rol' in o) rol = o.rol; if ('puede' in o) puede = o.puede; if ('linea' in o) linea = o.linea; if ('res' in o) enviarRes = o.res; if ('t' in o) t = o.t; } };
};
// 1. registra con los campos justos y sin nada más
{ const m = mk(); const r = m.reg.registrar(new Error('Falló con "Mia" 41.9028'), { origen: 'guardar' });
  assert.deepEqual(Object.keys(r).filter(k => k !== '_i').sort(), ['archivo', 'en_linea', 'linea', 'mensaje', 'navegador', 'ocurrio', 'rol', 'sistema', 'superficie', 'version'].sort()); ok();
  assert.equal(r.mensaje, 'guardar: Falló con [texto] [n]'); assert.equal(r.navegador, 'Chrome'); assert.equal(r.version, 'it27-v53'); ok();
  await m.reg.vaciar(); assert.equal(m.enviados.length, 1); assert.ok(!('_i' in m.enviados[0][0])); ok(); }
// 2. misma firma: una vez por sesión
{ const m = mk({ espera: 0 }); for (let i = 0; i < 10; i++) m.reg.registrar(new Error('igual')); assert.equal(m.reg.sesion(), 1); assert.equal(m.guardado.length, 1); ok(); }
// 3. tope de 20 por sesión, y 20 en el teléfono
{ const m = mk({ espera: 0 }); m.set({ puede: false }); for (let i = 0; i < 60; i++) m.reg.registrar(new Error('distinto ' + 'x'.repeat(i % 7) + String.fromCharCode(97 + (i % 26)) + ' ' + 'ab'.repeat(i))); assert.equal(m.reg.sesion(), 20); assert.ok(m.guardado.length <= 20); ok(); }
// 4. sin sesión / sin conexión: se guardan y se envían al volver, una sola vez
{ const m = mk({ espera: 0 }); m.set({ rol: null, puede: false, linea: false }); m.reg.registrar(new Error('uno')); m.reg.registrar(new Error('dos'));
  await m.reg.vaciar(); assert.equal(m.enviados.length, 0); assert.equal(m.guardado.length, 2); assert.equal(m.guardado[0].en_linea, false); ok();
  m.set({ rol: 'lau', puede: true, linea: true }); await m.reg.vaciar(); assert.equal(m.enviados.length, 1); assert.equal(m.enviados[0].length, 2); assert.equal(m.enviados[0][0].rol, 'lau'); assert.equal(m.guardado.length, 0); ok();
  await m.reg.vaciar(); await m.reg.vaciar(); assert.equal(m.enviados.length, 1); ok(); }
// 5. envíos concurrentes: una sola vez
{ let abre; const m = mk({ espera: 0, enviar: () => new Promise(r => { abre = r; }) }); m.reg.registrar(new Error('a')); const p1 = m.reg.vaciar(), p2 = m.reg.vaciar(); abre(true); assert.equal(await p2, false); await p1; assert.equal(m.guardado.length, 0); ok(); }
// 6. si el envío falla (tabla ausente, red caída o lanza), se queda en el teléfono y NO se registra el fallo
{ const m = mk({ espera: 0 }); m.set({ res: false }); m.reg.registrar(new Error('x1')); await m.reg.vaciar(); assert.equal(m.reg.sesion(), 1); assert.equal(m.guardado.length, 1); ok();
  const m2 = mk({ espera: 0, enviar: async () => { throw new Error('boom'); } }); m2.reg.registrar(new Error('x2')); await m2.reg.vaciar(); assert.equal(m2.reg.sesion(), 1); assert.equal(m2.guardado.length, 1); ok(); }
// 7. no hay bucle: si el almacén o el contexto lanzan, no se registra y no revienta; registrar dentro de registrar se ignora
{ let calls = 0; const m = mk({ guardar: () => { calls++; throw new Error('lleno'); } }); assert.doesNotThrow(() => m.reg.registrar(new Error('y'))); assert.equal(calls, 1); ok();
  let reg2; const m3 = mk({ contexto: () => { reg2.registrar(new Error('recursivo')); return { rol: 'osv', puedeEnviar: false }; } }); reg2 = m3.reg; m3.reg.registrar(new Error('z')); assert.equal(m3.reg.sesion(), 1); ok();
  const m4 = mk({ contexto: () => { throw new Error('ctx'); } }); assert.doesNotThrow(() => m4.reg.registrar(new Error('w'))); assert.equal(m4.reg.sesion(), 0); ok(); }
// 8. espera entre intentos: un fallo no se reintenta en cada error nuevo
{ const m = mk({ espera: 30e3 }); m.set({ res: false }); m.reg.registrar(new Error('e1')); await m.reg.vaciar(); m.reg.registrar(new Error('e2')); await m.reg.vaciar(); assert.equal(m.enviados.length, 1); m.set({ t: 1e12 + 31e3, res: true }); await m.reg.vaciar(); assert.equal(m.enviados.length, 2); ok(); }
// 9. el texto del estado: sin gráficas, vacío en una línea, y escapa HTML
assert.match(estadoHTML({ total: 0, filas: [] }), /Sin errores en los últimos 7 días/); ok();
assert.ok(!estadoHTML({ total: 1, filas: [{ ocurrio: '2032-01-01T10:00:00Z', version: 'v', superficie: 's', mensaje: '<b>x</b>' }] }).includes('<b>')); ok();
// 10. lo lanzado que no es un Error: clase, nombres de campos y código; los valores libres siguen tapados
{ const msg = (x, origen = 'js') => { const m = mk(); const r = m.reg.registrar(x, { origen }); return r.mensaje; };
  let s = msg({ viaje: { 'Mia Rossi': true, inicio: '2032-09-03' }, nota: 'Cena con Mia', 'teo@ejemplo.com': 1 });
  assert.equal(s, 'js: Object {viaje{?,inicio},nota,?}'); ok();
  s = msg({ code: '42501', message: 'permiso negado para "Mia" en 41.9028', details: 'Mia Rossi', hint: null }, 'cargar');
  assert.ok(s.startsWith('cargar: permiso negado para [texto]') && s.includes('Object code=42501 {code,message,details,hint}') && !/Mia|41\.9/.test(s), s); ok();
  class RespuestaRara { constructor() { this.status = 503; this.cuerpo = 'Teo'; } }
  assert.equal(msg(new RespuestaRara(), 'promesa'), 'promesa: RespuestaRara status=503 {status,cuerpo}'); ok();
  // el caso real: el JSON de un objeto lanzado como texto (o como mensaje de un Error)
  const j = JSON.stringify({ permisos: { camara: true, mapa: true }, quien: 'Mia' });
  assert.equal(msg(j), 'js: JSON {permisos{camara,mapa},quien}'); ok();
  assert.equal(msg(new Error(j)), 'js: JSON {permisos{camara,mapa},quien}'); ok();
  assert.equal(msg([{ id: 1, txt: 'Teo' }]), 'js: Array(1) {id,txt}'); ok();
  const grande = Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['campo_largo_numero_' + 'abcdefghij'[i % 10] + 'x'.repeat(i % 7), 1]));
  assert.ok(msg({ a: grande, b: grande, message: 'z '.repeat(300) }).length <= 200); ok();
  assert.equal(msg(new TypeError('x is undefined')), 'js: TypeError: x is undefined'); ok();
}
console.log(`prueba_v53_obs: ${n} comprobaciones, todas bien`);
