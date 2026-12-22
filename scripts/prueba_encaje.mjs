// v54: una sola regla de «cabe» para Día y Asistente. Cuenta el camino, no llama choque a lo que hace la otra persona y no promete lo que no comprobó.
import assert from 'node:assert/strict';
const G = await import('../web/reglas.js'), R = await import('../web/recos.js'); let n = 0;
const ok = (t, f) => { f(); n++; console.log('  ✓ ' + t); };
G.setIdioma?.('es');
const D = (oc, x = {}) => ({ d: 5, quien: 'osv', ocupados: oc, desde: null, porDesde: null, hasta: null, porHasta: null, ...x });
const cita = { a: 660, fin: 720, h: '11:00', txt: 'Encuentro', tipo: 'plan', quien: 'ambos', clave: 'plan:c' };
ok('de 10:00 a 11:00 con 25 min de camino no cabe antes del encuentro de las 11:00: propone después', () => {
  const sin = G.huecoDisponible({ disp: D([cita]), dur: 60 }), con = G.huecoConViaje({ disp: D([cita]), dur: 60, viaje: () => ({ min: 25, ruta: false }) });
  assert.equal(sin.ini, 600); assert.equal(con.cabe, true); assert.equal(con.ini, 745); assert.equal(con.ruta, false);
});
ok('a esa hora exacta (asistente) dice a qué no se llega', () => {
  const t = G.noCabePropuesta({ tabla: 'plan', d: 5, h: '10:00', quien: 'osv', txt: 'Palacio', dur_min: 60 }, {}, { disp: D([cita]), viaje: () => ({ min: 25, ruta: false }) });
  assert.match(t, /al menos 25 min de camino no se llega a Encuentro a las 11:00/);
  assert.equal(G.noCabePropuesta({ tabla: 'plan', d: 5, h: '09:30', quien: 'osv', txt: 'Palacio', dur_min: 60 }, {}, { disp: D([cita]), viaje: () => ({ min: 25, ruta: false }) }), null);
});
ok('lo anterior que termina tarde también cuenta', () => {
  const t = G.noCabePropuesta({ tabla: 'plan', d: 5, h: '12:00', quien: 'osv', txt: 'Palacio', dur_min: 60 }, {}, { disp: D([cita]), viaje: () => ({ min: 25, ruta: true }) }); assert.match(t, /Encuentro \(11:00\) termina muy tarde: llegar aquí toma unos 25 min/);
});
ok('un camino desconocido no vale cero: aparta 15 min y lo dice', () => {
  const x = G.huecoConViaje({ disp: D([cita]), dur: 60, viaje: () => null }); assert.equal(x.ini, 735); assert.equal(x.ruta, false);
  assert.match(G.noCabePropuesta({ tabla: 'plan', d: 5, h: '10:00', quien: 'osv', txt: 'Palacio', dur_min: 60 }, {}, { disp: D([cita]), viaje: () => null }), /no deja tiempo para ir a Encuentro a las 11:00, y ese camino no está calculado/);
});
ok('con ruta calculada a los dos lados, la ruta queda comprobada', () => assert.equal(G.huecoConViaje({ disp: D([cita]), dur: 60, viaje: () => ({ min: 5, ruta: true }) }).ruta, true));
ok('Torcello y el vuelo: con salida al aeropuerto a las 09:00 no cabe de 10:00 a 12:00', () => {
  const disp = D([{ a: 540, fin: 645, h: '09:00', txt: 'Al aeropuerto', tipo: 'plan', clave: 'plan:a' }], { hasta: 540, porHasta: { tipo: 'aeropuerto', h: '09:00', vuelo: '12:45', de: 'ambos' } });
  assert.match(G.noCabePropuesta({ tabla: 'plan', d: 18, h: '10:00', quien: 'ambos', txt: 'Torcello', dur_min: 120 }, {}, { disp, viaje: () => ({ min: 40, ruta: false }) }), /al aeropuerto a las 09:00/);
});
ok('un horario que cruza la medianoche se entiende: 19:00-02:00 no propone mediodía', () => {
  const fr = G.franjasDe({ texto: 'Diario 19:00-02:00 (según Zero)' }); assert.deepEqual(fr, [[1140, 1560]]);
  assert.equal(G.huecoConViaje({ disp: D([]), dur: 120, franjas: fr }).ini, 1140); assert.equal(G.franjasDe({ texto: 'cuesta de 20 a 5 EUR' }), null); assert.deepEqual(G.franjasDe({ texto: '9:00-13:30' }), [[540, 810]]);
});
const r = { id: 'x', nombre: 'Lugar', ciudad: 'Roma', para: 'osv', dur_min: 60, lat: 41.9, lng: 12.5 }, H = e => R.recosHTML('Roma', 'osv', 'Mia', [], {}, 5, [r], [], null, null, () => ({ estado: e, lineas: ['línea'] }));
ok('la tarjeta: si no cabe, el botón no ofrece agregar', () => { const no = H('no'); assert.ok(!/>Agregar al día</.test(no)); assert.match(no, />Ver qué día cabe</); for (const e of ['cabe', 'podria']) assert.match(H(e), />Agregar al día</); });
console.log(`${n} bien, 0 fallas`);
