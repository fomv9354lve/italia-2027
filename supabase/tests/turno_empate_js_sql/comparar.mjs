// Compara turnoEmpate() de web/reglas.js con private.turno_empate() de 2026-12-09_codex_sql.sql sobre los mismos casos (casos.json).
// Uso (con Supabase local arriba y las migraciones aplicadas): node supabase/tests/turno_empate_js_sql/comparar.mjs [contenedor_db]
// Cada caso corre en una transacción que se deshace (begin … rollback): no deja nada en la base.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const aqui = dirname(fileURLToPath(import.meta.url));
const { turnoEmpate } = await import(join(aqui, '../../../web/reglas.js'));
const casos = JSON.parse(readFileSync(join(aqui, 'casos.json'), 'utf8'));
const db = process.argv[2] || 'supabase_db_sb';
const lit = v => v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`;
let fallos = 0;
for (const c of casos) {
  const js = turnoEmpate(structuredClone(c.slots));
  const filas = c.slots.map(s => `(${lit(s.id)}, ${Number(s.d)}, ${lit(s.momento)}, ${lit(s.decidido_por ? 'elegido' : 'abierto')}, ${lit(s.decidido_por)}, ${lit(s.decidido_en)}::timestamptz)`);
  const sql = ['begin;', 'delete from public.votos_enviados; delete from public.votos; delete from public.candidatas; delete from public.slots;',
    filas.length ? `insert into public.slots (id, d, momento, estado, decidido_por, decidido_en) values ${filas.join(', ')};` : '',
    'select private.turno_empate();', 'rollback;'].join('\n');
  const out = execFileSync('docker', ['exec', '-i', db, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-At', '-q', '-v', 'ON_ERROR_STOP=1'], { input: sql }).toString().trim();
  const sqlr = out.split('\n').filter(Boolean).pop();
  const ok = js === c.espera && sqlr === c.espera;
  if (!ok) fallos++;
  console.log(`${ok ? 'ok' : 'not ok'} - ${c.caso}: js=${js} sql=${sqlr} espera=${c.espera}`);
}
console.log(`${casos.length - fallos}/${casos.length} iguales`);
process.exit(fallos ? 1 : 0);
