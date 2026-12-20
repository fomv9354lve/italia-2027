// Road to 9.0 · integrador: lo público que la app necesita viaja en web/datos_publicos.js (lo único de datos/ que llega al sitio publicado
// es el transporte). Comprueba que el módulo está al día, que no dice nada del itinerario y que la apertura de venta sale del plan en vivo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const raiz = new URL('../', import.meta.url), leer = r => readFileSync(new URL(r, raiz), 'utf8');
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓', t); };
const P = await import('../web/datos_publicos.js'), L = await import('../web/reservas_logica.js'), R = await import('../web/reglas.js');
const txt = leer('web/datos_publicos.js'), app = leer('web/app.js'), fuente = JSON.parse(leer('datos/entradas_oficial.json'));

ok('el módulo está al día con sus fuentes (armar_datos_publicos.py --comprobar)', () => {
  execFileSync('python3', [fileURLToPath(new URL('scripts/armar_datos_publicos.py', raiz)), '--comprobar'], { stdio: 'pipe' });
});
ok('cada sede lleva solo campos públicos y están las 20 de la fuente', () => {
  const PUB = ['id', 'sede', 'compra_oficial', 'estado', 'venta_desde', 'venta_dias_antes', 'venta_regla', 'venta_fuente', 'venta_consultado', 'horario']; // v53 (DAT-05): 'horario' = solo cierres semanales {dia: null}
  assert.equal(P.ENTRADAS.sedes.length, fuente.sedes.length);
  for (const s of P.ENTRADAS.sedes) { assert.deepEqual(Object.keys(s).filter(k => !PUB.includes(k)), [], s.id); assert.ok(s.id && s.sede && s.estado, s.id); }
  assert.deepEqual(Object.keys(P.ENTRADAS).sort(), ['sedes', 'verificado']);
});
ok('nada del itinerario: ni día ni hora del plan, ni fechas del viaje, ni trenes, ni correos', () => {
  assert.doesNotMatch(txt, /dia_plan|hora_plan|venta_abre_para_plan|precarga|cierres_y_avisos|"trenes"/);
  assert.doesNotMatch(txt, /2027-05-(0[2-9]|1[0-9])/);
  assert.doesNotMatch(txt, /[\w.+-]+@[\w-]+\.[\w.-]+/);
});
ok('la fuente privada sí trae lo que se dejó fuera (la prueba no es vacía)', () => {
  assert.ok(fuente.sedes.some(s => 'dia_plan' in s) && /2027-05-(0[2-9]|1[0-9])/.test(leer('datos/entradas_oficial.json')));
});
ok('estaciones: las mismas de datos/estaciones.json, con coordenadas y fuente', () => {
  const e = JSON.parse(leer('datos/estaciones.json')).estaciones; assert.deepEqual(P.ESTACIONES, e); assert.ok(e.length >= 5);
  for (const x of P.ESTACIONES) assert.ok(Number.isFinite(x.lat) && Number.isFinite(x.lng ?? x.lon), JSON.stringify(x).slice(0, 80));
});
ok('la plantilla de Apps Script es la del archivo fuente, letra por letra', () => assert.equal(P.GMAIL_GS, leer('web/gmail_reservas.gs.txt')));
ok('la app ya no lee de datos/ nada más que el transporte, ni baja la plantilla como archivo', () => {
  assert.deepEqual([...new Set([...app.matchAll(/\.\.\/datos\/([a-z_]+\.json)/g)].map(m => m[1]))], ['transporte_oficial.json']);
  assert.doesNotMatch(app, /fetch\('gmail_reservas\.gs\.txt'\)/); assert.equal((app.match(/import\('\.\/datos_publicos\.js'\)/g) || []).length, 3);
});
ok('apertura de venta: regla de la sede y día de la actividad HOY en el plan (se mueve con ella)', () => {
  const sede = id => P.ENTRADAS.sedes.find(s => s.id === id), menos = (d, k) => { const f = new Date(R.fechaIsoDia(d) + 'T00:00:00Z'); f.setUTCDate(f.getUTCDate() - k); return f.toISOString().slice(0, 10); };
  assert.equal(L.ventaAbre(sede('sansevero'), { d: 8 }), menos(8, 60)); assert.equal(L.ventaAbre(sede('sansevero'), { d: 9 }), menos(9, 60));
  assert.equal(L.ventaAbre(sede('colosseo'), { d: 4 }), menos(4, 30)); assert.notEqual(L.ventaAbre(sede('colosseo'), { d: 4 }), L.ventaAbre(sede('colosseo'), { d: 6 }));
  assert.equal(L.ventaAbre(sede('biennale'), { d: 16 }), '2026-12-01'); assert.equal(L.ventaAbre(sede('biennale'), null), '2026-12-01');
  assert.equal(L.ventaAbre(sede('accademia'), { d: 12 }), null, 'sin regla publicada no se inventa fecha');
  assert.equal(L.ventaAbre(sede('colosseo'), { d: '' }), null); assert.equal(L.ventaAbre(sede('colosseo'), null), null, 'sin día no hay fecha');
  assert.equal(L.enlaceDeSede(sede('colosseo'), { d: 4 }).venta_abre, menos(4, 30)); assert.equal(L.enlaceDeSede(sede('colosseo')).venta_abre, null);
});
ok('con el viaje real configurado, la regla da las mismas fechas que antes estaban escritas a mano en la fuente', () => {
  // Las fechas escritas a mano en la fuente privada salieron de «N días antes de la visita»: la regla debe reproducirlas con el día del plan.
  for (const s of fuente.sedes.filter(x => x.venta_dias_antes && /^\d{4}-\d{2}-\d{2}$/.test(x.venta_abre_para_plan || ''))) {
    const visita = new Date(s.venta_abre_para_plan + 'T00:00:00Z'); visita.setUTCDate(visita.getUTCDate() + s.venta_dias_antes);
    assert.equal(visita.getUTCDate(), s.dia_plan, `${s.id}: ${s.venta_dias_antes} días antes del día ${s.dia_plan}`);
  }
});
console.log(`ok ${n} pruebas de datos públicos`);
