// Carga de hoteles candidatos (9-dic): lee datos/hoteles_candidatos.json y escribe datos/hoteles_carga.sql (privado: datos/ no va a git).
// El SQL hace upsert por id en public.lugares con tipo 'hotel'; no borra nada. Requiere antes la migración 2026-12-09_lugares_hotel.sql.
// Uso: nice -n 15 node scripts/cargar_hoteles.mjs [entrada.json] [salida.sql]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entrada = resolve(process.argv[2] || resolve(raiz, 'datos/hoteles_candidatos.json'));
const salida = resolve(process.argv[3] || resolve(raiz, 'datos/hoteles_carga.sql'));
const FUENTE = 'investigación 2026-12-09';
const AUTOR = 'osv'; // el sello (trigger) usa mi_rol() si hay sesión; corriendo como postgres toma este valor
const COLUMNAS = ['id', 'nombre', 'ciudad', 'lat', 'lng']; // ya tienen columna en lugares: no se repiten en `hotel`

const crudo = JSON.parse(readFileSync(entrada, 'utf8'));
const lista = Array.isArray(crudo) ? crudo : crudo.hoteles;
if (!Array.isArray(lista) || !lista.length) throw new Error('No hay hoteles en ' + entrada);

const filas = lista.map((h, i) => {
  const falta = ['id', 'nombre', 'ciudad'].filter(k => typeof h[k] !== 'string' || !h[k].trim());
  if (falta.length) throw new Error(`Hotel ${i}: falta ${falta.join(', ')}`);
  if (!Number.isFinite(h.lat) || !Number.isFinite(h.lng)) throw new Error(`Hotel ${h.id}: lat/lng no numéricos`);
  const hotel = Object.fromEntries(Object.entries(h).filter(([k]) => !COLUMNAS.includes(k)));
  return { id: 'hotel-' + h.id, nombre: h.nombre, ciudad: h.ciudad, lat: h.lat, lng: h.lng, web: h.web_oficial ?? null, nota: h.por_que ?? null, hotel };
});
const ids = new Set(filas.map(f => f.id));
if (ids.size !== filas.length) throw new Error('Hay ids repetidos');

const json = JSON.stringify(filas);
let etiqueta = 'hoteles_carga';
while (json.includes('$' + etiqueta + '$')) etiqueta += '_x';
const q = s => `'${String(s).replace(/'/g, "''")}'`;

const sql = `-- Generado por scripts/cargar_hoteles.mjs el ${new Date().toISOString().slice(0, 10)}. Privado: no va a git.
-- Upsert de ${filas.length} hoteles en public.lugares (tipo 'hotel'). No borra nada. Requiere 2026-12-09_lugares_hotel.sql aplicada.
begin;

insert into public.lugares (id, tipo, nombre, ciudad, lat, lng, web, fuente, nota, hotel, editado_por)
select e->>'id', 'hotel', e->>'nombre', e->>'ciudad', (e->>'lat')::double precision, (e->>'lng')::double precision,
       e->>'web', ${q(FUENTE)}, e->>'nota', e->'hotel', ${q(AUTOR)}
from jsonb_array_elements($${etiqueta}$${json}$${etiqueta}$::jsonb) e
on conflict (id) do update set
  tipo = excluded.tipo, nombre = excluded.nombre, ciudad = excluded.ciudad, lat = excluded.lat, lng = excluded.lng,
  web = excluded.web, fuente = excluded.fuente, nota = excluded.nota, hotel = excluded.hotel, editado_por = excluded.editado_por;

do $$ begin
  if (select count(*) from public.lugares where tipo = 'hotel' and id = any (array[${[...ids].map(q).join(',')}])) <> ${filas.length} then
    raise exception 'La carga de hoteles no dejó las ${filas.length} filas esperadas';
  end if;
end $$;

commit;
`;
writeFileSync(salida, sql);
console.log(`ok ${filas.length} hoteles → ${salida}`);
