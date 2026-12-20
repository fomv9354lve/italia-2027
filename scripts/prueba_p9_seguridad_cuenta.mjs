// Road to 9.0 · m_seguridad_cuenta: lógica pura (S05.2/T27, S05.3, S05.4/T25, P03.1, B04.1, B04.6, B04.7, B04.8).
// Correr: node scripts/prueba_p9_seguridad_cuenta.mjs
import assert from 'node:assert/strict';
import { crearOutbox, almacenMemoria, baseDe } from '../web/offline/outbox.js';
import { errorDeRetorno, textoErrorEntrada, tieneReserva, avisosNuevos, textoCierre, segundosParaReenviar, textoBytes } from '../web/r9_cuenta.js';
import { histFila, histLista, paqueteDatos, tituloFila, detalleCambio } from '../web/mas_ola1.js';
let n = 0; const prueba = (nombre, f) => Promise.resolve().then(f).then(() => { n++; console.log('  ✓ ' + nombre); }, e => { console.log('  ✗ ' + nombre + '\n    ' + e.message); process.exitCode = 1; });

// Servidor simulado con la regla de base_editado (como el disparador) y el filtro editado=eq de PostgREST.
function servidor(filas) {
  const reloj = { t: 100 }; const log = []; let caida = false; const falla = [];
  const db = { caida: v => { caida = v; }, filas, log, nuevoEditado: () => 'T' + (++reloj.t) };
  db.sb = { from: tabla => ({
    update: resto => { const fs = []; const q = { eq(c, v) { fs.push([c, v]); return q; }, is(c, v) { fs.push([c, v]); return q; }, select() { return q; },
      then(ok, mal) { return Promise.resolve().then(() => {
        log.push({ op: 'update', tabla, resto, fs });
        if (caida) return { error: { message: 'TypeError: Failed to fetch' } };
        const f = filas.find(r => fs.every(([c, v]) => (r[c] ?? null) === v));
        if (!f) return { data: [], error: null };
        if (resto.base_editado != null && resto.base_editado !== f.editado) return { error: { code: 'PT409', status: 409, message: 'Alguien más cambió esto mientras lo editabas: revísalo y vuelve a intentar' } };
        const { base_editado, ...campos } = resto; Object.assign(f, campos, { editado: db.nuevoEditado() }); return { data: [{ ...f }], error: null };
      }).then(ok, mal); } }; return q; },
    select: () => { const fs = []; const q = { eq(c, v) { fs.push([c, v]); return q; }, maybeSingle() { return Promise.resolve({ data: filas.find(r => fs.every(([c, v]) => r[c] === v)) || null, error: null }); } }; return q; },
    insert: fila => { if (filas.some(r => r.id === fila.id)) return Promise.resolve({ error: { code: '23505', message: 'duplicate key' } }); filas.push({ ...fila, editado: db.nuevoEditado() }); return Promise.resolve({ error: null }); },
  }) };
  return db;
}
const nuevaCola = () => crearOutbox({ almacen: almacenMemoria(), enLinea: () => true, reloj: { set: () => 1, clear: () => { } }, azar: () => 0.5 });

await prueba('S05.2/T27 baseDe marca rev cuando la fila trae base_editado', () => {
  assert.equal(baseDe({ id: 1, editado: 'T1', txt: 'a', base_editado: null }, { id: 1, txt: 'b' }).rev, true);
  assert.equal(baseDe({ id: 1, editado: 'T1', txt: 'a' }, { id: 1, txt: 'b' }).rev, undefined); // base sin la migración: no se manda nada nuevo
});
await prueba('S05.2/T27 el cliente manda base_editado solo si la base lo tiene (compatibilidad hacia atrás)', async () => {
  for (const [col, espera] of [[true, true], [false, false]]) {
    const db = servidor([{ id: 'p', txt: 'a', editado: 'T1', ...(col ? { base_editado: null } : {}) }]); const ob = nuevaCola();
    await ob.encolar('plan', { id: 'p', txt: 'b' }, null, { existe: true, base: baseDe(db.filas[0], { id: 'p', txt: 'b' }) });
    await ob.vaciar(db.sb); assert.equal('base_editado' in db.log[0].resto, espera); assert.equal(db.filas[0].txt, 'b');
  }
});
await prueba('S05.3/T27 pérdida de conexión en medio: B edita otro campo, al volver se fusionan los dos sin duplicar', async () => {
  const db = servidor([{ id: 'p', txt: 'a', h: '10:00', editado: 'T1', base_editado: null }]); const ob = nuevaCola();
  await ob.encolar('plan', { id: 'p', txt: 'A cambió el texto' }, null, { existe: true, base: baseDe(db.filas[0], { id: 'p', txt: 'x' }) });
  db.caida(true); let r = await ob.vaciar(db.sb); assert.equal(r.detenido, true); assert.equal(await ob.pendientes(), 1);
  db.filas[0].h = '11:30'; db.filas[0].editado = 'T50'; // B guardó otra cosa mientras A no tenía señal
  db.caida(false); r = await ob.vaciar(db.sb);
  assert.equal(r.enviados, 1); assert.equal(await ob.pendientes(), 0); assert.equal(db.filas[0].txt, 'A cambió el texto'); assert.equal(db.filas[0].h, '11:30');
  r = await ob.vaciar(db.sb); assert.equal(r.enviados, 0); // no se reenvía
});
await prueba('S05.2/T27 mismo campo cambiado por los dos: conflicto visible, no se pisa', async () => {
  const db = servidor([{ id: 'p', txt: 'a', editado: 'T1', base_editado: null }]); const ob = nuevaCola();
  await ob.encolar('plan', { id: 'p', txt: 'de A' }, null, { existe: true, base: baseDe(db.filas[0], { id: 'p', txt: 'x' }) });
  db.filas[0].txt = 'de B'; db.filas[0].editado = 'T60';
  const r = await ob.vaciar(db.sb); assert.equal(r.conflictos, 1); assert.equal(db.filas[0].txt, 'de B');
  assert.equal((await ob.conflictos()).length, 1); assert.equal((await ob.fallidos()).length, 0);
});
await prueba('S05.2 el rechazo PT409 del servidor se trata como choque (se fusiona), no como fallo permanente', async () => {
  const db = servidor([{ id: 'p', txt: 'a', h: '10:00', editado: 'T1', base_editado: null }]); const ob = nuevaCola();
  const base = baseDe(db.filas[0], { id: 'p', txt: 'x' });
  await ob.encolar('plan', { id: 'p', txt: 'de A' }, null, { existe: true, base });
  // Carrera: entre el filtro y la escritura alguien cambia la fila; el servidor contesta PT409.
  const orig = db.sb.from; let una = true;
  db.sb.from = t => { const o = orig(t); const up = o.update; o.update = resto => { if (una && resto.base_editado) { una = false; db.filas[0].h = '12:00'; db.filas[0].editado = 'T70'; return { eq() { return this; }, is() { return this; }, select() { return this; }, then: (ok) => Promise.resolve({ error: { code: 'PT409', status: 409, message: 'x mientras lo editabas' } }).then(ok) }; } return up(resto); }; return o; };
  const r = await ob.vaciar(db.sb);
  assert.equal((await ob.fallidos()).length, 0); assert.equal(r.enviados, 1); assert.equal(db.filas[0].txt, 'de A'); assert.equal(db.filas[0].h, '12:00');
});
await prueba('S05.3 reintento de un insert con la misma llave cuenta como hecho (cola idempotente)', async () => {
  const db = servidor([]); const ob = nuevaCola();
  const { fila } = await ob.encolar('pagos', { monto: 5 }, null, { insertar: true }); db.filas.push({ id: fila.id });
  const r = await ob.vaciar(db.sb); assert.equal(r.enviados, 1); assert.equal(await ob.pendientes(), 0); assert.equal(db.filas.length, 1);
});
await prueba('B04.5 descartarTodo vacía la cola de la cuenta', async () => {
  const ob = nuevaCola(); await ob.encolar('plan', { id: 'x', txt: 'q' }, null, { existe: true }); await ob.encolar('plan', { txt: 'z' });
  assert.equal(await ob.pendientes(), 2); await ob.descartarTodo(); assert.equal(await ob.pendientes(), 0);
});
await prueba('B04.1 error de Google por la dirección: mensaje claro en español e inglés', () => {
  const er = errorDeRetorno('?error=server_error&error_code=unexpected_failure&error_description=Database+error+saving+new+user', '');
  assert.ok(er); assert.match(textoErrorEntrada(er, false), /no está invitada a este viaje.*organizador/); assert.match(textoErrorEntrada(er, true), /isn't invited to this trip.*organizer/);
  assert.equal(errorDeRetorno('?demo', ''), null);
  const h = errorDeRetorno('', '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'); assert.match(textoErrorEntrada(h, false), /Ese enlace o código venció/); assert.doesNotMatch(textoErrorEntrada(h, false), /Email link is invalid/);
  assert.match(textoErrorEntrada(errorDeRetorno('?error=access_denied', ''), false), /Se canceló/);
});
await prueba('B04.8 reenviar el código espera 30 s', () => { assert.equal(segundosParaReenviar(1000, 1000), 30); assert.equal(segundosParaReenviar(1000, 21000), 10); assert.equal(segundosParaReenviar(1000, 99000), 0); });
await prueba('S05.4 restaurar avisa si tenía reserva', () => {
  assert.equal(tieneReserva('plan', { reservado: true }), true); assert.equal(tieneReserva('plan', { txt: 'x' }), false);
  assert.equal(tieneReserva('hoteles', { confirmacion: 'ABC' }), true); assert.equal(tieneReserva('traslados', { boleto: 'sí' }), true);
  assert.equal(tieneReserva('traslados', { ingesta_clave: 'k' }), true); assert.equal(tieneReserva('tareas', { txt: 'x' }), false);
});
await prueba('S05.4 avisos nuevos tras restaurar', () => {
  const a = [{ regla: 'r', d: 3, txt: 'x' }], b = [{ regla: 'r', d: 3, txt: 'x' }, { regla: 'enc', d: 4, txt: 'choque' }];
  assert.deepEqual(avisosNuevos(a, b).map(h => h.txt), ['choque']); assert.equal(avisosNuevos(b, b).length, 0);
});
await prueba('P03.1 dos pagos iguales se distinguen (fecha y quién pagó) y el historial no los junta', () => {
  const r = { osv: 'Teo', lau: 'Mia' };
  const p = (id, quien, fecha) => ({ tabla: 'pagos', fila: id, accion: 'INSERT', quien: 'osv', t: '2037-12-10T10:00:00Z', antes: null, despues: { comercio: 'Bar', monto: 10, moneda: 'EUR', fecha, pagado_por: quien } });
  const l = histLista([p('1', 'osv', '2038-05-04'), p('2', 'lau', '2038-05-05')], r, false, 25);
  assert.equal(l.length, 2); assert.notEqual(l[0].texto, l[1].texto); assert.match(l[0].texto, /4 may/); assert.doesNotMatch(l[0].texto, /2038-05-04/); assert.match(l[1].texto, /Mia/);
  const mismo = histLista([p('1', 'osv', '2038-05-04'), p('1', 'osv', '2038-05-04')], r, false, 25); assert.equal(mismo.length, 1); // el mismo cambio repetido sí se junta
});
await prueba('P03.1 detalle antes y después, y texto largo expandible', () => {
  const largo = 'x'.repeat(200);
  const h = histFila({ tabla: 'plan', fila: 'q', accion: 'UPDATE', quien: 'lau', t: 't', antes: { txt: largo, nota: 'a', editado: 1, base_editado: null }, despues: { txt: largo, nota: 'b', editado: 2, base_editado: null } }, { osv: 'Teo', lau: 'Mia' }, true);
  assert.deepEqual(h.detalle, [{ campo: 'note', antes: 'a', despues: 'b' }]); assert.equal(h.completo.length, 200); assert.ok(tituloFila('plan', { txt: largo }).length <= 80);
  assert.deepEqual(detalleCambio({ tabla: 'perfil', accion: 'UPDATE', antes: { a: 1 }, despues: { a: 2 } }), []); // el perfil no enseña detalle
  assert.deepEqual(detalleCambio({ tabla: 'plan', accion: 'INSERT', despues: { txt: 'a', lat: 1 } }, false).map(d => d.campo), ['texto', 'latitud']); // A4: una alta enseña sus datos, con etiqueta
});
await prueba('B04.7 «Mis datos» exporta lo propio y lo compartido, sin el perfil privado ajeno', () => {
  const E = { perfil: [{ rol: 'osv', respuestas: { comida: 'x' } }, { rol: 'lau', respuestas: { secreto: 'y' } }], posiciones: [{ rol: 'lau', lat: 1 }], plan: [{ id: 1 }],
    miembros: [{ rol: 'osv', email: 'o@x', user_id: 'u1', nombre: 'Teo' }, { rol: 'lau', email: 'l@x', user_id: 'u2', nombre: 'Mia' }] };
  const p = paqueteDatos(E, {}, 'osv', false), s = JSON.stringify(p);
  assert.equal(p.tablas.perfil.length, 1); assert.equal(p.tablas.posiciones.length, 0); assert.equal(p.tablas.plan.length, 1);
  assert.ok(!s.includes('secreto') && !s.includes('l@x') && !s.includes('u2')); assert.ok(s.includes('Mia')); assert.match(p.aviso, /no el perfil privado/);
  assert.match(paqueteDatos(E, {}, 'osv', true).aviso, /not the other person/);
});
await prueba('B04.6 el texto de cierre dice qué pasa con lo pendiente', () => {
  assert.match(textoCierre(0, false), /nada pendiente/); assert.match(textoCierre(2, false), /2 cambios sin enviar se quedan en este teléfono.*nunca con otra.*boletos.*se quedan/); assert.match(textoCierre(1, true), /1 change is not sent yet\. It stays on this phone/); assert.doesNotMatch(textoCierre(2, false) + textoCierre(2, true), /borrar|delete|remove/i); // decisión del dueño, 16-dic-2026
});
await prueba('B04.10 bytes legibles', () => { assert.equal(textoBytes(500), '500 B'); assert.equal(textoBytes(2048), '2.0 KB'); assert.equal(textoBytes(null), 'no se sabe'); });
console.log(`\n${n} pruebas pasaron`); if (process.exitCode) console.log('HAY FALLAS');
