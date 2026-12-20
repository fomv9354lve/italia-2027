// v53 PRUEBAS: ARQ-01 (fin() de r9/chk fija el código de salida) e INV-08 (?clima desconocido se ignora).
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chk, fin } from './r9/chk.mjs';
const aqui = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'v53p-'));
// ARQ-01 .mjs: un guion con una comprobación en FAIL sale distinto de 0; uno limpio, con 0.
for (const [nombre, cond, esperado] of [['fallo', false, 1], ['limpio', true, 0]]) {
  const f = join(tmp, nombre + '.mjs');
  writeFileSync(f, `import { chk, fin } from ${JSON.stringify(join(aqui, 'r9', 'chk.mjs'))};\nchk('X', 'x', ${cond}, 'detalle');\nfin();\n`);
  const r = spawnSync('node', [f], { encoding: 'utf8' });
  chk('ARQ-01', `chk.mjs: guion ${nombre} sale con ${esperado}`, r.status === esperado, `salió ${r.status}`);
}
// ARQ-01 .py
for (const [nombre, cond, esperado] of [['fallo', 'False', 1], ['limpio', 'True', 0]]) {
  const f = join(tmp, nombre + '.py');
  writeFileSync(f, `import sys\nsys.path.insert(0, ${JSON.stringify(join(aqui, 'r9'))})\nfrom chk import chk, fin\nchk('X', 'x', ${cond}, 'detalle')\nfin()\n`);
  const r = spawnSync('python3', [f], { encoding: 'utf8' });
  chk('ARQ-01', `chk.py: guion ${nombre} sale con ${esperado}`, r.status === esperado, `salió ${r.status}`);
}
// INV-08: app.js no carga en Node; se extrae climaDe y se corre con un location falso.
const app = readFileSync(join(aqui, '..', 'web', 'app.js'), 'utf8');
const m = app.match(/function climaDe\(d\) \{[\s\S]*?\n\}\n/);
chk('INV-08', 'climaDe se encuentra en app.js', !!m, 'no se halló');
if (m) {
  const prueba = (q) => new Function('location', 'COORD', 'CIUDAD', 'CLIMA', 'Date', m[0] + '; return climaDe(1);')({ search: q }, {}, {}, {}, Date);
  chk('INV-08', '?clima=xyz se ignora (tipo sol, no real)', prueba('?clima=xyz').tipo === 'sol' && prueba('?clima=xyz').real === false, JSON.stringify(prueba('?clima=xyz')));
  chk('INV-08', '?clima=lluvia sigue valiendo', prueba('?clima=lluvia').tipo === 'lluvia', '');
}
// ARQ-04 (ronda 2): una prueba MUDA (sale con 0 y no deja ninguna línea de resumen) no puede dar VERDE en scripts/bateria.sh.
// Se arma un proyecto falso con web/sw.js y pruebas de Node de juguete, y se corre la batería de verdad (BASE puesto, sin pruebas .py, para que el aviso de «sin navegador» no cuente).
// Con BATERIA_SH=<ruta> se puede apuntar a otra copia del guion (así se demuestra que la versión anterior daba VERDE).
{
  const bateria = process.env.BATERIA_SH || join(aqui, 'bateria.sh');
  const proy = mkdtempSync(join(tmpdir(), 'v53bat-')); mkdirSync(join(proy, 'web')); mkdirSync(join(proy, 'scripts'));
  writeFileSync(join(proy, 'web', 'sw.js'), "const V = 'it27-vprueba';\n");
  const t = (n, cuerpo) => writeFileSync(join(proy, 'scripts', `prueba_${n}.mjs`), cuerpo);
  const correr = () => { const r = spawnSync('bash', [bateria, proy, join(proy, 'ev')], { encoding: 'utf8', env: { ...process.env, BASE: 'http://localhost:1' } }); let res = ''; try { res = readFileSync(join(proy, 'ev', 'resumen.txt'), 'utf8'); } catch {} return { r, res }; };
  t('bien', "console.log('3 bien, 0 fallas');\n");
  let { r, res } = correr();
  chk('ARQ-04', 'batería con una prueba con resumen: VERDE y sale con 0', /RESULTADO: VERDE/.test(res) && r.status === 0, res);
  t('muda', "console.log('hola');\nconsole.log('listo');\n"); // exit 0, ninguna aserción visible
  ({ r, res } = correr());
  chk('ARQ-04', 'una prueba muda (exit 0, sin resumen) queda como SIN_RESUMEN, contada aparte', /^SIN_RESUMEN +prueba_muda/m.test(res) && /SIN_RESUMEN: 1/.test(res) && /pruebas con MAL: 0/.test(res), res);
  chk('ARQ-04', 'una prueba muda impide el VERDE y la batería sale distinto de 0', /RESULTADO: ROJO/.test(res) && r.status !== 0, `${r.status} ${res.split('\n').pop()}`);
  chk('ARQ-04', 'la prueba con resumen sigue contada como OK', /^OK +prueba_bien/m.test(res), res);
  t('muda', "console.log('2 fallas');\n"); // exit 0 pero dice fallas: sigue siendo MAL, no SIN_RESUMEN
  ({ r, res } = correr());
  chk('ARQ-04', 'exit 0 con «2 fallas» sigue siendo MAL', /^MAL +prueba_muda/m.test(res), res);
  t('muda', "console.log('3 bien, 0 fallas');\n");
  ({ r, res } = correr());
  chk('ARQ-04', 'arreglada la prueba (resumen presente) vuelve el VERDE', /RESULTADO: VERDE/.test(res) && r.status === 0, res);
}
// ARQ-05: en bash, una variable sin llaves pegada a «»» u otro carácter de varios bytes se lee como otro nombre y, con set -u, el guion muere a media verificación.
for (const f of ['publicar.sh', 'antes_de_publicar.sh', 'revisar_repo.sh', 'poner_llaves.command']) {
  const malas = readFileSync(join(aqui, f), 'utf8').split('\n').filter(l => !/^\s*#/.test(l) && /\$[A-Za-z_]\w*[^\x00-\x7F]/.test(l));
  chk('ARQ-05', `${f}: ninguna variable sin llaves junto a un carácter no ASCII`, !malas.length, malas.join(' | ').slice(0, 200));
}
chk('ARQ-05', 'publicar.sh: el verificador sigue redirecciones (Cloudflare manda index.html a la carpeta y sin -L se compara una página vacía)', !/curl -fsS --max/.test(readFileSync(join(aqui, 'publicar.sh'), 'utf8')));
fin();
