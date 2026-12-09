// Pruebas de la lógica de ingest/compartir (supabase/functions/ingest/logica.js). Uso: node scripts/prueba_compartir.mjs → «ok N»
import assert from 'node:assert/strict';
import { planCompartir, textoSugerencia, cuerpoVision, nombreDeVision, tipoImagen, MAX_IMAGEN_B64 } from '../supabase/functions/ingest/logica.js';
let n = 0;
const prueba = (nombre, f) => { try { f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); } };
const img = 'iVBORw0KGgo' + 'A'.repeat(200);

prueba('texto libre → resolver', () => assert.deepEqual(planCompartir({ texto_o_url: ' Da Enzo al 29 ' }), { tipo: 'resolver', entrada: 'Da Enzo al 29' }));
prueba('enlace de Maps, incluso dentro de texto → resolver con el enlace', () => {
  assert.deepEqual(planCompartir({ texto_o_url: 'Mira esto https://maps.app.goo.gl/abc123.' }), { tipo: 'resolver', entrada: 'https://maps.app.goo.gl/abc123' });
  assert.equal(planCompartir({ texto_o_url: 'https://www.google.com/maps/place/Roma' }).tipo, 'resolver');
});
prueba('dominio parecido a Maps no cuenta', () => assert.equal(planCompartir({ texto_o_url: 'https://google.com.evil.io/maps/x' }).tipo, 'enlace_externo'));
prueba('TikTok/Instagram → enlace externo con el texto que lo acompaña', () => {
  const p = planCompartir({ texto_o_url: 'Pizza increíble https://www.tiktok.com/@x/video/1' });
  assert.deepEqual(p, { tipo: 'enlace_externo', url: 'https://www.tiktok.com/@x/video/1', texto: 'Pizza increíble' });
});
prueba('vacío y acepta alias texto/url', () => {
  assert.equal(planCompartir({}).motivo, 'empty'); assert.equal(planCompartir(null).motivo, 'empty');
  assert.equal(planCompartir({ url: 'Roma' }).tipo, 'resolver');
});
prueba('imagen: prefijo data:, límite y base64 inválido', () => {
  assert.equal(planCompartir({ imagen: 'data:image/png;base64,' + img }).imagen, img);
  assert.equal(planCompartir({ imagen: 'A'.repeat(MAX_IMAGEN_B64 + 1) }).motivo, 'image_too_large');
  assert.equal(planCompartir({ imagen: 'no es base64!!' }).motivo, 'bad_image');
  assert.equal(planCompartir({ imagen: img, texto_o_url: 'x' }).tipo, 'imagen');
});
prueba('texto de la sugerencia', () => {
  assert.equal(textoSugerencia({ resuelto: { nombre: 'Da Enzo', direccion: 'Via X, Roma', place_id: 'ChIJabc' } }), 'Da Enzo · Via X, Roma'); // el place_id va en su columna, no en el texto
  assert.equal(textoSugerencia({ resuelto: { nombre: 'Da Enzo', direccion: 'Via X, Roma', place_id: 'ChIJabc' }, conId: true }), 'Da Enzo · Via X, Roma [ChIJabc]'); // respaldo sin columna
  assert.match(textoSugerencia({ plan: { tipo: 'enlace_externo', url: 'https://t.co/x', texto: 'Pizza' } }), /^Pizza · https:\/\/t\.co\/x \(sin lugar/);
  assert.match(textoSugerencia({ plan: { tipo: 'resolver', entrada: 'algo' } }), /^algo \(sin lugar/);
});
prueba('visión: cuerpo con imagen y lectura de la respuesta', () => {
  const c = cuerpoVision(img); assert.equal(c.messages[0].content[0].source.media_type, 'image/png'); assert.equal(tipoImagen('/9j/xx'), 'image/jpeg');
  assert.deepEqual(nombreDeVision({ content: [{ type: 'text', text: 'Claro: {"nombre":"Roscioli","ciudad":"Roma"}' }] }), { nombre: 'Roscioli', ciudad: 'Roma' });
  assert.equal(nombreDeVision({ content: [{ type: 'text', text: '{"nombre":null,"ciudad":null}' }] }), null);
  assert.equal(nombreDeVision({ content: [{ type: 'text', text: 'sin json' }] }), null); assert.equal(nombreDeVision(null), null);
});
// ---- Ronda 2 parte A (Codex): A7 (compartir) ----
import { identificadoDe } from '../supabase/functions/ingest/logica.js';
prueba('A7: un place_id sin nombre no se guarda como texto vacío ni cuenta como identificado', () => {
  const resuelto = { place_id: 'ChIJabcdefghijk', nombre: null, direccion: null, via: 'enlace' };
  const t = textoSugerencia({ resuelto, entrada: 'https://www.google.com/maps/place/?q=place_id:ChIJabcdefghijk' });
  assert.ok(t.trim().length > 20 && t.includes('google.com/maps'), t);
  assert.equal(identificadoDe(resuelto), false); assert.equal(identificadoDe({ nombre: 'Da Enzo', place_id: 'x' }), true); assert.equal(identificadoDe(null), false);
});

console.log('ok ' + n);
