// Guarda de los esquemas de salida estructurada que el servidor manda al modelo.
// Motivo (9-dic-2026): la API devolvió 400 «Enum value … does not match declared type ['string','null']» y el asistente quedó caído.
// Regla: un nodo con `enum` no puede declarar `type` como lista; lo anulable con opciones va con anyOf.
// Los objetos cierran con additionalProperties:false y required completo, y cada esquema tiene como mucho 16 campos con unión de tipos.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const R = new URL('../supabase/functions/', import.meta.url);
const leer = f => fs.readFileSync(new URL(f, R), 'utf8');
const sinTipos = s => s.replace(/: Record<string, unknown>/g, '').replace(/\(t: string\)/g, '(t)');
const ag = leer('agente/index.ts'), vg = leer('vigia/index.ts');
const A = new Function(sinTipos(ag.slice(ag.indexOf('const obj ='), ag.indexOf('// Guarda con la MISMA'))) + '; return { TICKET, CORREO, CHAT, CHAT_MOVER };')();
const V = new Function(sinTipos(vg.slice(vg.indexOf('const obj ='), vg.indexOf('const sistema ='))) + '; return { EXTRACCION };')();
const { ESQUEMA } = await import(new URL('concierge/logica.js', R));
const { ESQUEMA_RESERVA } = await import(new URL('ingest/llm_reservas.js', R));
const esquemas = { 'agente.TICKET': A.TICKET, 'agente.CORREO': A.CORREO, 'agente.CHAT': A.CHAT, 'agente.CHAT_MOVER': A.CHAT_MOVER, /* [r4b] esquema con accion y ref (mover/quitar) */ 'vigia.EXTRACCION': V.EXTRACCION, 'concierge.ESQUEMA': ESQUEMA, 'ingest.ESQUEMA_RESERVA': ESQUEMA_RESERVA };
let ok = 0, uniones = 0;
const revisar = (n, ruta) => {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) return n.forEach((x, i) => revisar(x, `${ruta}[${i}]`));
  if ('enum' in n) assert.ok(!Array.isArray(n.type), `${ruta}: enum junto a type en lista (la API lo rechaza; usar anyOf)`);
  if (Array.isArray(n.type) || n.anyOf) uniones++;
  if (n.type === 'object') {
    assert.equal(n.additionalProperties, false, `${ruta}: falta additionalProperties:false`);
    assert.deepEqual([...(n.required || [])].sort(), Object.keys(n.properties || {}).sort(), `${ruta}: required no lista todas las propiedades`);
  }
  for (const [k, v] of Object.entries(n)) revisar(v, `${ruta}.${k}`);
};
for (const [nombre, e] of Object.entries(esquemas)) {
  uniones = 0; revisar(e, nombre);
  assert.ok(uniones <= 16, `${nombre}: ${uniones} campos con unión de tipos (tope de la API: 16)`);
  ok++;
}
console.log('ok ' + ok);
