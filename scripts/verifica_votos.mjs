// Verificación exhaustiva de las reglas de voto de Insieme (web/reglas.js).
// No prueba ejemplos: recorre TODOS los estados posibles de un slot (2 personas, 1 a 4 candidatas,
// cada casilla vacía / ♥ / ✕) y revisa propiedades que deben valer siempre. También revisa el turno de desempate
// y que los avisos de horas vacías sean ciertos. Sale con 1 si alguna falla.
// Uso: node scripts/verifica_votos.mjs [ruta a reglas.js]
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const ruta = resolve(process.argv[2] || resolve(aqui, '../web/reglas.js'));
const { resultado, turnoEmpate, revisar, setIdioma, quienVoto, letreroResultado, estadoEnvio, votosVisibles, resultadoSellado, otroYaVoto, puedeCambiarVoto, puedeEnviarVoto } = await import(pathToFileURL(ruta).href);

const VAL = [null, 'si', 'veto'];
const ids = n => Array.from({ length: n }, (_, i) => 'L' + i);
const otro = r => (r === 'osv' ? 'lau' : 'osv');
function* estados(n) {
  const total = 3 ** (2 * n);
  for (let k = 0; k < total; k++) { let x = k; const m = []; for (let i = 0; i < 2 * n; i++) { m.push(VAL[x % 3]); x = Math.floor(x / 3); } yield m; }
}
// m: primeras n casillas son de osv, las siguientes n de lau
const votosDe = (m, n) => ids(n).flatMap((id, i) => [m[i] && { slot_id: 's', lugar_id: id, rol: 'osv', valor: m[i] }, m[n + i] && { slot_id: 's', lugar_id: id, rol: 'lau', valor: m[n + i] }].filter(Boolean));
const candsDe = n => ids(n).map(id => ({ slot_id: 's', lugar_id: id }));
const R = (m, n, turno) => resultado({ id: 's' }, candsDe(n), votosDe(m, n), turno);
const ganadoras = r => (r.tipo === 'elegida' ? [r.lugar_id] : r.tipo === 'empate' ? [...r.opciones] : []);
const igual = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
function* permutaciones(a) { if (a.length <= 1) { yield a; return; } for (let i = 0; i < a.length; i++) for (const p of permutaciones([...a.slice(0, i), ...a.slice(i + 1)])) yield [a[i], ...p]; }
const pinta = (m, n) => ids(n).map((id, i) => `${id}:${m[i] === 'si' ? '♥' : m[i] === 'veto' ? '✕' : '·'}${m[n + i] === 'si' ? '♥' : m[n + i] === 'veto' ? '✕' : '·'}`).join(' ') + ' (osv,lau)';

const fallas = {}; const cuenta = {}; let revisados = 0, revisados8 = 0;
const falla = (prop, det) => { (fallas[prop] ||= []).push(det); };
const obs = {}; const anota = (k, det) => { (obs[k] ||= { n: 0, ej: det }).n++; };

for (let n = 1; n <= 4; n++) {
  const L = ids(n);
  for (const m of estados(n)) for (const turno of ['osv', 'lau']) {
    revisados++;
    const r = R(m, n, turno);
    const vetadas = L.filter((_, i) => m[i] === 'veto' || m[n + i] === 'veto');
    const vivas = L.filter(id => !vetadas.includes(id));
    if (turno === 'osv') cuenta[`${n}:${r.tipo}`] = (cuenta[`${n}:${r.tipo}`] || 0) + 1;

    // P1 forma: tipos conocidos; nunca gana una vetada; un empate tiene 2 o más opciones y lo decide quien tiene el turno
    if (!['ninguna', 'elegida', 'empate', 'sin_decision', 'esperando', 'sin_votos'].includes(r.tipo)) falla('P1 tipo desconocido', pinta(m, n));
    for (const g of ganadoras(r)) if (!vivas.includes(g)) falla('P1 gana una vetada', pinta(m, n));
    if (r.tipo === 'empate' && (r.opciones.length < 2 || r.decide !== turno)) falla('P1 empate mal formado', pinta(m, n));
    if (r.tipo === 'elegida' && !(m[L.indexOf(r.lugar_id)] === 'si' && m[n + L.indexOf(r.lugar_id)] === 'si')) falla('P1 elegida sin ♥ de los dos', pinta(m, n));

    // P2 unanimidad: si hay un lugar vivo con ♥ de los dos, el resultado sale de esos lugares
    const dobles = vivas.filter(id => m[L.indexOf(id)] === 'si' && m[n + L.indexOf(id)] === 'si');
    if (dobles.length && !igual(ganadoras(r), dobles)) falla('P2 unanimidad', pinta(m, n));

    // P3 anonimato: intercambiar a las dos personas (y el turno) da el mismo resultado en espejo
    const esp = [...m.slice(n), ...m.slice(0, n)]; const r2 = R(esp, n, otro(turno));
    const espejo = r.tipo === r2.tipo && igual(ganadoras(r), ganadoras(r2)) && (r.tipo !== 'esperando' || r2.falta === otro(r.falta)) && (r.tipo !== 'empate' || r2.decide === otro(r.decide));
    if (!espejo) falla('P3 anonimato', pinta(m, n));

    // P4 neutralidad: renombrar las candidatas renombra el resultado y nada más
    if (n <= 3) for (const p of permutaciones(L.map((_, i) => i))) {
      const mp = []; p.forEach((src, dst) => { mp[dst] = m[src]; mp[n + dst] = m[n + src]; });
      const rp = R(mp, n, turno); const mapa = g => 'L' + p.indexOf(+g.slice(1));
      if (rp.tipo !== r.tipo || !igual(ganadoras(r).map(mapa), ganadoras(rp))) { falla('P4 neutralidad', pinta(m, n)); break; }
    }

    // P5 monotonía: si X va ganando o empatada, mejorar a X o empeorar a otra no puede hacer que gane otra sin X
    for (const X of ganadoras(r)) {
      const cambios = [];
      L.forEach((Y, i) => [0, n].forEach(off => {
        const c = m[off + i];
        if (Y === X && c === null) cambios.push([off + i, 'si']);
        if (Y !== X && c === 'si') cambios.push([off + i, null], [off + i, 'veto']);
        if (Y !== X && c === null) cambios.push([off + i, 'veto']);
      }));
      for (const [pos, v] of cambios) { const m2 = [...m]; m2[pos] = v; const g2 = ganadoras(R(m2, n, turno)); if (g2.length && !g2.includes(X)) falla('P5 monotonía', `${pinta(m, n)} → ${pinta(m2, n)}`); }
    }

    // P8 letreros honestos: lo que dice la pantalla no contradice el voto (antes: 770 «sin votos» con algún voto y 2 312 «esperando a X» con X ya votado)
    if (turno === 'osv') {
      const voto = rol => L.some((_, i) => m[(rol === 'osv' ? 0 : n) + i] !== null);
      const q = quienVoto({ id: 's' }, candsDe(n), votosDe(m, n));
      if (q.osv !== voto('osv') || q.lau !== voto('lau')) falla('P8 quienVoto no coincide con los votos', pinta(m, n));
      for (const idioma of ['es', 'en']) {
        setIdioma(idioma); const t = letreroResultado(r, q);
        if (!t || /undefined|\[object/.test(t)) falla('P8 letrero vacío o roto', `${idioma}: ${pinta(m, n)} → «${t}»`);
        if ((voto('osv') || voto('lau')) && /sin votos|no votes yet/i.test(t)) falla('P8 «sin votos» cuando alguien ya votó', `${idioma}: ${pinta(m, n)} → «${t}»`);
        if (r.tipo === 'esperando' && voto(r.falta) && /esperando el voto|waiting for/i.test(t)) falla('P8 «esperando a X» cuando X ya votó', `${idioma}: ${pinta(m, n)} → «${t}»`);
        if (r.tipo === 'esperando' && !voto(r.falta) && !/esperando el voto|waiting for/i.test(t)) falla('P8 falta el «esperando a X» cuando X no votó', `${idioma}: ${pinta(m, n)} → «${t}»`);
      }
      setIdioma('es'); revisados8++;
    }

    // P9 voto sellado (enviar): antes de que los dos envíen, lo que veo y el resultado que calculo no dependen del voto del otro;
    // cuando los dos enviaron, se ve todo y el resultado es el mismo que con todos los votos. La marca del otro no se ve si yo no envié.
    if (n <= 3 && turno === 'osv') {
      const todos = votosDe(m, n);
      for (const yo of ['osv', 'lau']) {
        const el = otro(yo), sin = todos.filter(v => v.rol === yo);
        for (const env of [[], [yo], [el], [yo, el]]) {
          const enviados = env.map(rol => ({ slot_id: 's', rol }));
          const e = estadoEnvio(enviados, 's', yo), vis = votosVisibles(todos, 's', yo, enviados);
          const esperado = env.includes(yo) ? (env.includes(el) ? 'ambos' : 'falta_otro') : 'sin_enviar';
          if (e !== esperado) falla('P9 estadoEnvio', `yo=${yo} enviados=${env} → ${e}, esperaba ${esperado}`);
          if (!sin.every(v => vis.includes(v))) falla('P9 lo mío siempre se ve', `yo=${yo} enviados=${env}`);
          if (e === 'ambos' ? vis.length !== todos.length : vis.length !== sin.length) falla('P9 el voto del otro se ve solo cuando los dos enviaron', `yo=${yo} enviados=${env} ${pinta(m, n)}`);
          const rs = resultadoSellado({ id: 's' }, candsDe(n), todos, 'lau', yo, enviados);
          const ref = e === 'ambos' ? resultado({ id: 's' }, candsDe(n), todos, 'lau') : resultado({ id: 's' }, candsDe(n), sin, 'lau');
          if (JSON.stringify(rs) !== JSON.stringify(ref)) falla('P9 el resultado sellado depende del voto del otro antes de tiempo', `yo=${yo} enviados=${env} ${pinta(m, n)}`);
          // P10 botón «Enviar mi voto»: se puede cambiar el voto propio solo antes de enviar, y enviar solo con algo votado y sin haber enviado.
          // Lo que el otro haya votado (aunque sea una sola ✕) nunca abre nada: ni habilita enviar ni cambia lo que yo veo.
          if (puedeCambiarVoto(enviados, 's', yo) !== (e === 'sin_enviar')) falla('P10 el voto propio se cambia solo antes de enviar', `yo=${yo} enviados=${env}`);
          if (puedeEnviarVoto(todos, enviados, 's', yo) !== (e === 'sin_enviar' && sin.length > 0)) falla('P10 enviar exige algo votado por mí y no haber enviado', `yo=${yo} enviados=${env} ${pinta(m, n)}`);
          if (!puedeCambiarVoto(undefined, 's', yo)) falla('P10 sin sellado (servidor viejo) el voto propio se puede cambiar', `yo=${yo}`);
          if (e !== 'ambos' && todos.filter(v => v.rol === el).some(v => vis.includes(v))) falla('P10 un voto del otro (aunque sea una sola ✕) se ve antes de que los dos envíen', `yo=${yo} enviados=${env} ${pinta(m, n)}`);
          const oy = otroYaVoto(todos, 's', yo, enviados);
          if ((e === 'sin_enviar' && oy !== null) || (e === 'falta_otro' && oy !== false) || (e === 'ambos' && oy !== true)) falla('P9 otroYaVoto filtra o miente', `yo=${yo} enviados=${env} → ${oy}`);
        }
      }
    }
  }
}

// P6 turno de desempate: debe decidir quien NO decidió el último empate, sin importar ediciones posteriores de slots viejos
const t = i => `2029-09-0${i}T10:00:00Z`;
const base = [{ id: 'd03-cena', decidido_por: 'lau', editado: t(1) }, { id: 'd05-cena', decidido_por: 'osv', editado: t(2) }];
if (turnoEmpate(base) !== 'lau') falla('P6 turno básico', `esperaba lau, dio ${turnoEmpate(base)}`);
const reservado = [{ ...base[0], estado: 'reservado', reserva_hora: '20:30', editado: t(3) }, base[1]]; // el disparador sello() pone editado = now() en cada UPDATE
if (turnoEmpate(reservado) !== 'lau') falla('P6 el turno cambia al reservar un slot ya decidido', `último empate lo decidió osv, así que toca lau; turnoEmpate dio ${turnoEmpate(reservado)}`);
const sinFecha = [{ id: 'd03-cena', decidido_por: 'lau' }, { id: 'd05-cena', decidido_por: 'osv' }]; // modo demo o caché sin 'editado'
if (turnoEmpate(sinFecha) !== 'lau') falla('P6 el turno ignora el orden si falta «editado» (demo, sin señal)', `esperaba lau, dio ${turnoEmpate(sinFecha)}`);

// P7 un aviso «sin nada planeado de X a Y» debe ser verdad: ningún plan de esa persona puede caer dentro de esa ventana
setIdioma('es');
const E7 = { plan: [{ id: 'p2', d: 3, h: '10:20', quien: 'lau', txt: 'Aterriza' }, { id: 'p3', d: 3, h: '11:00', quien: 'ambos', txt: 'Tren', dur_min: 60 }, { id: 'p4', d: 3, h: '15:00', quien: 'ambos', txt: 'Panteón', dur_min: 120 }],
  slots: [], candidatas: [], votos: [], lugares: [], hoteles: [], traslados: [], pagos: [], tareas: [], acuerdos: [], presupuesto: [], perfil: [], sugerencias: [], posiciones: [], miembros: [] };
const aMin = x => { const [h, mi] = x.split(':').map(Number); return h * 60 + mi; };
for (const h of revisar(E7, new Date('2026-12-09T12:00:00Z')).filter(h => h.regla === 'lau_vacio' && h.d === 3)) {
  const [a, b] = (h.txt.match(/\d{1,2}:\d{2}/g) || []).map(aMin);
  const dentro = E7.plan.filter(p => p.dur_min && aMin(p.h) < b && aMin(p.h) + p.dur_min > a);
  if (dentro.length) falla('P7 aviso de horas vacías que no están vacías', `«${h.txt}», pero ${dentro.map(p => `${p.txt} va de ${p.h} a ${Math.floor((aMin(p.h) + p.dur_min) / 60)}:${String((aMin(p.h) + p.dur_min) % 60).padStart(2, '0')}`).join('; ')}`);
}

// Modelo: 3 candidatas, preferencias estrictas, voto sincero (♥ a tu favorita, ✕ a la que menos quieres)
const ords = [...permutaciones(['A', 'B', 'C'])]; const perfil = {}; const mueller = { primero: [0, 0, 0], segundo: [0, 0, 0] };
for (const po of ords) for (const pl of ords) {
  const cands = ['A', 'B', 'C'].map(id => ({ slot_id: 's', lugar_id: id }));
  const vs = [{ rol: 'osv', lugar_id: po[0], valor: 'si' }, { rol: 'osv', lugar_id: po[2], valor: 'veto' }, { rol: 'lau', lugar_id: pl[0], valor: 'si' }, { rol: 'lau', lugar_id: pl[2], valor: 'veto' }].map(v => ({ slot_id: 's', ...v }));
  const r = resultado({ id: 's' }, cands, vs, 'lau'); perfil[r.tipo] = (perfil[r.tipo] || 0) + 1;
  // Voto por veto (Mueller 1978): la primera persona tacha su peor; la segunda tacha su peor de las dos que quedan
  const quedan = ['A', 'B', 'C'].filter(x => x !== po[2]); const peor2 = quedan.sort((a, b) => pl.indexOf(b) - pl.indexOf(a))[0]; const gana = quedan.find(x => x !== peor2);
  mueller.primero[po.indexOf(gana)]++; mueller.segundo[pl.indexOf(gana)]++;
}

console.log(`Estados revisados: ${revisados} (1 a 4 candidatas × 2 turnos)`);
for (const n of [1, 2, 3, 4]) console.log(`  ${n} candidata(s):`, ['elegida', 'empate', 'esperando', 'sin_votos', 'ninguna'].map(k => `${k} ${cuenta[`${n}:${k}`] || 0}`).join(' · '));
console.log(`\nLetreros honestos (P8): ${revisados8} estados en español e inglés. Voto sellado (P9 y P10): estados de 1 a 3 candidatas × 2 personas × 4 combinaciones de envío.`);
console.log('\nModelo de voto sincero, 36 perfiles de preferencias con 3 candidatas:');
console.log('  regla actual:', Object.entries(perfil).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log(`  voto por veto en turnos: decide siempre (36 de 36). Quien tacha primero recibe 1.ª/2.ª/3.ª opción ${mueller.primero.join('/')}; quien tacha después ${mueller.segundo.join('/')}`);
const props = Object.keys(fallas);
console.log(props.length ? `\n✗ ${props.length} propiedad(es) fallan:` : '\n✓ Todas las propiedades se cumplen.');
for (const p of props) console.log(`  ✗ ${p} (${fallas[p].length}). ${fallas[p][0]}`);
process.exit(props.length ? 1 : 0);
