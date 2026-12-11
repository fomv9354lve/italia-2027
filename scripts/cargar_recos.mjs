// Carga de recomendaciones del día (9-dic): lee datos/recomendaciones.json y escribe datos/recos_carga.sql (privado: datos/ no va a git).
// El SQL hace upsert por id en public.lugares con tipo 'actividad' y la ficha en `reco`; no borra nada y no pisa un lugar que no sea recomendación.
// Requiere antes la migración 2026-12-09_lugares_reco.sql. El id se conserva tal cual: la app busca la foto local en web/fotos/<id>.jpg.
// Uso: nice -n 15 node scripts/cargar_recos.mjs [entrada.json] [salida.sql]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entrada = resolve(process.argv[2] || resolve(raiz, 'datos/recomendaciones.json'));
const salida = resolve(process.argv[3] || resolve(raiz, 'datos/recos_carga.sql'));
const AUTOR = 'osv'; // el sello (trigger) usa mi_rol() si hay sesión; corriendo como postgres toma este valor
const COLUMNAS = ['id', 'nombre', 'ciudad', 'lat', 'lng']; // ya tienen columna en lugares: no se repiten en `reco`
const PARA = { ambos: 'juntos', osv: 'osv', lau: 'lau' }; // la columna `para` de lugares dice 'juntos'; la ficha conserva 'ambos'

const crudo = JSON.parse(readFileSync(entrada, 'utf8'));
const lista = Array.isArray(crudo) ? crudo : crudo.recomendaciones;
if (!Array.isArray(lista) || !lista.length) throw new Error('No hay recomendaciones en ' + entrada);

const filas = lista.map((r, i) => {
  const falta = ['id', 'nombre', 'ciudad'].filter(k => typeof r[k] !== 'string' || !r[k].trim());
  if (falta.length) throw new Error(`Recomendación ${i}: falta ${falta.join(', ')}`);
  if (!Number.isFinite(r.lat) || !Number.isFinite(r.lng)) throw new Error(`Recomendación ${r.id}: lat/lng no numéricos`);
  if (!PARA[r.para]) throw new Error(`Recomendación ${r.id}: «para» debe ser ambos, osv o lau`);
  const reco = Object.fromEntries(Object.entries(r).filter(([k]) => !COLUMNAS.includes(k)));
  return { id: r.id, nombre: r.nombre, ciudad: r.ciudad, lat: r.lat, lng: r.lng, para: PARA[r.para], web: r.compra_oficial ?? null, fuente: typeof r.fuente === 'string' ? r.fuente : null, reco };
});
const ids = new Set(filas.map(f => f.id));
if (ids.size !== filas.length) throw new Error('Hay ids repetidos');

const json = JSON.stringify(filas);
let etiqueta = 'recos_carga';
while (json.includes('$' + etiqueta + '$')) etiqueta += '_x';
const q = s => `'${String(s).replace(/'/g, "''")}'`;
const lista_ids = `array[${[...ids].map(q).join(',')}]`;

const sql = `-- Generado por scripts/cargar_recos.mjs el ${new Date().toISOString().slice(0, 10)}. Privado: no va a git.
-- Upsert de ${filas.length} recomendaciones en public.lugares (tipo 'actividad', ficha en reco). No borra nada. Requiere 2026-12-09_lugares_reco.sql aplicada.
begin;

do $$ begin
  if exists (select 1 from public.lugares where id = any (${lista_ids}) and reco is null) then
    raise exception 'Hay lugares con el mismo id que una recomendación y que no son recomendación: no se pisa nada';
  end if;
end $$;

insert into public.lugares (id, tipo, nombre, ciudad, lat, lng, para, web, fuente, reco, editado_por)
select e->>'id', 'actividad', e->>'nombre', e->>'ciudad', (e->>'lat')::double precision, (e->>'lng')::double precision,
       e->>'para', e->>'web', e->>'fuente', e->'reco', ${q(AUTOR)}
from jsonb_array_elements($${etiqueta}$${json}$${etiqueta}$::jsonb) e
on conflict (id) do update set
  tipo = excluded.tipo, nombre = excluded.nombre, ciudad = excluded.ciudad, lat = excluded.lat, lng = excluded.lng,
  para = excluded.para, web = excluded.web, fuente = excluded.fuente, reco = excluded.reco, editado_por = excluded.editado_por
  where public.lugares.reco is not null;

do $$ begin
  if (select count(*) from public.lugares where reco is not null and id = any (${lista_ids})) <> ${filas.length} then
    raise exception 'La carga de recomendaciones no dejó las ${filas.length} filas esperadas';
  end if;
end $$;

commit;
`;
writeFileSync(salida, sql);
console.log(`ok ${filas.length} recomendaciones → ${salida}`);
