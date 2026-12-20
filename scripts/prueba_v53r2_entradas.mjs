// v53 ronda 2 (DAT-10): las 20 sedes de entradas dicen cuándo abre su venta o dicen que no lo publican. Demo 2032, sin red.
// Correr: node scripts/prueba_v53r2_entradas.mjs (sale con 1 si algo falla).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const G = await import('../web/reglas.js'), L = await import('../web/reservas_logica.js'), { ENTRADAS } = await import('../web/datos_publicos.js');
G.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
const RAIZ = decodeURIComponent(new URL('../', import.meta.url).pathname), A = readFileSync(RAIZ + 'web/app.js', 'utf8');
let n = 0, f = 0;
const ok = (nombre, fn) => { try { fn(); n++; console.log('  ✓', nombre); } catch (e) { f++; console.log('  ✗', nombre, '|', String(e.message).split('\n')[0].slice(0, 300)); } };
const sede = id => ENTRADAS.sedes.find(s => s.id === id), iso = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''));
ok('hay 20 sedes y cada una tiene regla (fecha, días antes) o la marca explícita «no_publica», con fuente https y fecha de consulta', () => {
  assert.equal(ENTRADAS.sedes.length, 20);
  for (const s of ENTRADAS.sedes) {
    assert.ok(['fecha', 'dias_antes', 'no_publica'].includes(s.venta_regla), s.id + ' sin venta_regla');
    assert.match(String(s.venta_fuente), /^https:\/\//, s.id + ' sin fuente'); assert.ok(iso(s.venta_consultado), s.id + ' sin consulta');
    if (s.venta_regla === 'fecha') assert.ok(iso(s.venta_desde), s.id); if (s.venta_regla === 'dias_antes') assert.ok(s.venta_dias_antes > 0, s.id);
    if (s.venta_regla === 'no_publica') assert.ok(!s.venta_desde && !s.venta_dias_antes, s.id);
  }
});
ok('sede con «tantos días antes»: Coliseo, visita el día 4 de la demo (2032-05-04) → venta 2032-04-04; calculada', () => {
  const e = L.enlaceDeSede(sede('colosseo'), { d: 4 }); assert.equal(e.venta_abre, '2032-04-04'); assert.equal(e.venta_calculada, true); assert.equal(e.venta_no_publica, false);
});
ok('Sansevero a 60 días: visita el día 8 → 2032-03-09', () => assert.equal(L.enlaceDeSede(sede('sansevero'), { d: 8 }).venta_abre, '2032-03-09'));
ok('sede con fecha fija (Bienal): no depende del día de la visita y no es calculada', () => {
  const e = L.enlaceDeSede(sede('biennale'), { d: 16 }); assert.equal(e.venta_abre, sede('biennale').venta_desde); assert.equal(e.venta_calculada, false);
});
ok('sede sin regla (Accademia): sin fecha y con la marca «no publica»', () => {
  const e = L.enlaceDeSede(sede('accademia'), { d: 12 }); assert.equal(e.venta_abre, null); assert.equal(e.venta_no_publica, true);
});
ok('la pantalla dice «esta sede no publica cuándo abre la venta: revisa su sitio» (es) y su versión en inglés', () => {
  assert.match(A, /esta sede no publica cuándo abre la venta: revisa su sitio/); assert.match(A, /this venue does not publish when sales open: check its site/);
});
ok('el dato público no lleva texto privado ni fechas del itinerario real', () => {
  const t = readFileSync(RAIZ + 'web/datos_publicos.js', 'utf8');
  assert.ok(!/venta_nota|cierres_y_avisos|precarga|2027-05/.test(t));
});
console.log(`\n${n} bien, ${f} mal`); process.exit(f ? 1 : 0);
