// Pruebas de supabase/functions/concierge/logica.js. Uso: node scripts/prueba_concierge.mjs → «ok N pruebas»
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizarTexto, fragmentoLiteral, largoVisible, leerSeguro, textoAcotado, ipPrivada, caduca, diasCaducidad, construirFilas, armarFuentes, htmlATexto, urlPublica, enlaceMenu, campoPermitido, CAMPOS, ESQUEMA } from '../supabase/functions/concierge/logica.js';

let n = 0;
const fallo = (nombre, e) => { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); };
const pend = [];
const prueba = (nombre, f) => { try { const r = f(); if (r && r.then) pend.push(r.then(() => { n++; }, e => fallo(nombre, e))); else n++; } catch (e) { fallo(nombre, e); } };
const AHORA = Date.parse('2026-12-09T12:00:00Z');

const place = {
  googleMapsUri: 'https://maps.google.com/?cid=1',
  reviews: [
    { text: { text: 'La carbonara es  la mejor.\nAll the vegetarian options were limited.' }, publishTime: '2026-10-01T00:00:00Z', googleMapsUri: 'https://maps.google.com/r1' },
    { originalText: { text: 'Cash only, no cards accepted. Bring euros.' } },
  ],
};
const web = [{ url: 'https://trattoria.example/menu', texto: 'Prenotazioni aperte 30 giorni prima. Carciofi alla giudia, Cacio e pepe.' }];
const fuentes = armarFuentes({ place, web, hoy: '2026-12-09T12:00:00.000Z' });

prueba('fuentes: reseñas y web con id, tipo y url', () => {
  assert.deepEqual(fuentes.map(f => [f.id, f.tipo]), [['resena1', 'resena'], ['resena2', 'resena'], ['web1', 'web_oficial']]);
  assert.match(fuentes[1].url, /^https:\/\/maps\.google\.com\/\?cid=1#/); // sin enlace propio: el del lugar + identidad de la reseña (cada fuente es distinta)
  assert.equal(armarFuentes({ place: { reviews: Array(8).fill({ text: { text: 'x'.repeat(20) } }), googleMapsUri: 'u' }, hoy: 'h' }).length, 5); // máximo 5 reseñas
});
prueba('fragmento: includes EXACTO sobre el texto entregado (sin normalizar nada)', () => {
  assert.equal(fragmentoLiteral('La carbonara es  la mejor', fuentes[0].texto), true);
  assert.equal(fragmentoLiteral('la CARBONARA es la mejor', fuentes[0].texto), false, 'mayúsculas distintas');
  assert.equal(fragmentoLiteral('La carbonara es la mejor', fuentes[0].texto), false, 'un espacio de menos');
  assert.equal(fragmentoLiteral('Cash\u00a0only,\nno cards', 'Cash only, no cards accepted'), false, 'espacio duro + salto de línea');
  assert.equal(fragmentoLiteral('caf\u0065\u0301 espresso', 'caf\u00e9 espresso'), false, 'e + acento combinante no es é');
  assert.equal(fragmentoLiteral("l'ultima cena", 'l\u2019ultima cena'), false, 'apóstrofo recto no es tipográfico');
  assert.equal(fragmentoLiteral('caffè', 'caffe expreso'), false);
  assert.equal(fragmentoLiteral('', 'algo'), false); assert.equal(fragmentoLiteral('        ', 'algo     más'), false);
  assert.equal(fragmentoLiteral('la', 'la carbonara'), false, 'demasiado corto');
  assert.equal(fragmentoLiteral('x'.repeat(201), 'x'.repeat(300)), false, 'demasiado largo');
  assert.equal(fragmentoLiteral(null, 'a'), false);
});
prueba('el largo se mide en caracteres visibles, no en unidades UTF-16', () => {
  const e4 = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}'.repeat(4); // 4 familias: 4 visibles, 44 unidades
  assert.equal(largoVisible(e4), 4); assert.ok(e4.length > 8);
  assert.equal(fragmentoLiteral(e4, 'x' + e4 + 'y'), false, 'cuatro emojis no alcanzan el mínimo de ocho');
  assert.equal(fragmentoLiteral('\u{1F355}'.repeat(8), '\u{1F355}'.repeat(8)), true);
  assert.equal(largoVisible('e\u0301a'), 2);
});
prueba('armarFuentes entrega y guarda el MISMO texto recortado', () => {
  const f = armarFuentes({ place: {}, web: [{ url: 'https://a.it', texto: 'a'.repeat(50000) }], hoy: 'h' });
  assert.equal(f[0].texto.length, 30000);
});
prueba('caducidad: citas de reservas 45 días, resto 30', () => {
  assert.equal(diasCaducidad('cita:reservas'), 45);
  for (const c of CAMPOS.filter(c => c !== 'cita:reservas')) assert.equal(diasCaducidad(c), 30, c);
  assert.equal(caduca('cita:reservas', AHORA), '2027-01-23T12:00:00.000Z');
  assert.equal(caduca('cita:platos', AHORA), '2027-01-08T12:00:00.000Z');
  assert.throws(() => caduca('cita:platos', 'no es fecha'));
});

// [ronda 5] El concierge guarda CITAS: ningún valor afirma nada del lugar; el texto mostrado es el fragmento literal, marcado «cita, no verificado».
const buenos = [
  { campo: 'cita:reservas', fuente_id: 'web1', fragmento: 'Prenotazioni aperte 30 giorni prima' },
  { campo: 'cita:platos', fuente_id: 'web1', fragmento: 'Cacio e pepe' },
  { campo: 'cita:pago', fuente_id: 'resena2', fragmento: 'Cash only, no cards accepted' },
];
const citaPura = (f, campo) => assert.deepEqual(f.valor, { tipo: 'cita', verificado: false, tema: campo, marca: CL.MARCA_CITA, fecha_fuente: f.valor.fecha_fuente });
prueba('ítems con fragmento literal se guardan como cita no verificada, con fuente y caducidad', () => {
  const { filas, descartados } = construirFilas({ items: buenos, fuentes, lugar_id: 'g:ChIJx', ahora: AHORA });
  assert.equal(descartados.length, 0); assert.equal(filas.length, 3);
  const r = filas[0];
  assert.equal(r.lugar_id, 'g:ChIJx'); assert.equal(r.tipo_fuente, 'web_oficial'); assert.equal(r.fuente_url, 'https://trattoria.example/menu');
  for (const f of filas) citaPura(f, f.campo);
  assert.ok(!JSON.stringify(filas.map(f => f.valor)).match(/dias_antes|Cash only|Solo efectivo|opens/), 'el valor no deriva ningún hecho');
  assert.equal(r.caduca, '2027-01-23T12:00:00.000Z'); assert.equal(r.verificado, '2026-12-09T12:00:00.000Z');
  assert.equal(filas[2].tipo_fuente, 'resena'); assert.equal(filas[2].caduca, '2027-01-08T12:00:00.000Z');
});
prueba('ALUCINACIÓN simulada: el fragmento inventado se descarta, el real se queda', () => {
  const items = [...buenos, { campo: 'cita:vegetariano', fuente_id: 'resena1', fragmento: 'The whole menu is vegan and gluten free' }, { campo: 'cita:platos', fuente_id: 'web1', fragmento: 'Bistecca alla fiorentina da 1 kg' }];
  const { filas, descartados } = construirFilas({ items, fuentes, lugar_id: 'g:ChIJx', ahora: AHORA });
  assert.equal(filas.length, 3); assert.deepEqual(descartados.map(d => d.motivo), ['fragmento', 'fragmento']);
});
prueba('el fragmento debe estar en SU fuente, no en otra', () => {
  assert.equal(construirFilas({ items: [{ campo: 'cita:pago', fuente_id: 'resena1', fragmento: 'Cash only, no cards accepted' }], fuentes, lugar_id: 'g:x', ahora: AHORA }).filas.length, 0);
});
prueba('se descartan: fuente inexistente, fragmento vacío o corto, campo no permitido, horario, duplicados, basura', () => {
  const base = { campo: 'cita:platos', fuente_id: 'web1', fragmento: 'Carciofi alla giudia' };
  const f2 = [...fuentes, { id: 'web2', tipo: 'web_oficial', url: 'https://t.it/h', texto: 'Aperto dalle 12:30 alle 15' }];
  const items = [{ ...base, fuente_id: 'web9' }, { ...base, fragmento: '' }, { ...base, fragmento: 'ci' }, { ...base, campo: 'horario' }, { ...base, campo: 'alerta:solo_efectivo' },
    { ...base, fuente_id: 'web2', fragmento: 'Aperto dalle 12:30 alle 15' }, base, { ...base }, null, 'texto'];
  const { filas, descartados } = construirFilas({ items, fuentes: f2, lugar_id: 'g:x', ahora: AHORA });
  assert.equal(filas.length, 1);
  assert.deepEqual(descartados.map(d => d.motivo), ['fuente', 'fragmento', 'fragmento', 'campo', 'campo', 'horario', 'duplicado', 'forma', 'forma']);
  assert.deepEqual(construirFilas({ items: 'no es lista', fuentes, lugar_id: 'g:x', ahora: AHORA }).filas, []);
});
prueba('horarios y hechos derivados: ni el esquema del LLM ni la lista de temas los admiten', () => {
  assert.ok(!CAMPOS.some(c => /hor|abre|cierra|precio|rating|alerta|solo_efectivo|sin_vegetariano|ventana/i.test(c)));
  // v52: el tema de mariscos vivos se retiró (era una anécdota, no una regla): ni el esquema ni el prompt lo ofrecen, y una cita con ese tema se descarta.
  assert.ok(!CAMPOS.includes('cita:mariscos_vivos') && !CL.TEMAS['cita:mariscos_vivos']);
  assert.deepEqual(construirFilas({ items: [{ campo: 'cita:mariscos_vivos', fuente_id: 'web1', fragmento: 'Cacio e pepe' }], fuentes, lugar_id: 'g:x', ahora: AHORA }).descartados.map(d => d.motivo), ['campo']);
  assert.doesNotMatch(readFileSync(new URL('../supabase/functions/concierge/index.ts', import.meta.url), 'utf8'), /mariscos_vivos|seafood|tank/i);
  assert.equal(campoPermitido('horario'), false); assert.equal(campoPermitido('alerta:solo_efectivo'), false);
  assert.ok(!JSON.stringify(ESQUEMA).match(/horario|dias_antes|texto/i), 'el modelo solo devuelve tema, fuente y cita');
  assert.equal(CL.diasAntesDe, undefined); assert.equal(CL.ETIQUETAS, undefined); assert.equal(CL.planReemplazo, undefined);
});
prueba('afirmaciones: solo los booleanos estructurados de Places; un dato ausente no afirma nada', () => {
  const a = CL.afirmacionesPlaces({ place: { googleMapsUri: 'https://maps/x', paymentOptions: { acceptsCashOnly: true }, servesVegetarianFood: false }, lugar_id: 'g:x', ahora: AHORA });
  assert.deepEqual(a.map(x => [x.campo, x.tipo_fuente, x.valor.tipo, x.valor.valor]), [['places:solo_efectivo', 'places', 'dato_proveedor', true], ['places:vegetariano', 'places', 'dato_proveedor', false]]);
  assert.deepEqual(CL.afirmacionesPlaces({ place: { googleMapsUri: 'https://maps/x', paymentOptions: {} }, lugar_id: 'g:x', ahora: AHORA }), []);
  assert.deepEqual(CL.afirmacionesPlaces({ place: { paymentOptions: { acceptsCashOnly: true } }, lugar_id: 'g:x', ahora: AHORA }), [], 'sin URL de la fuente no hay evidencia');
});
prueba('SQL: agregar_evidencias solo agrega (sin delete), con bloqueo por lugar, solo citas o datos del proveedor, solo para service_role', () => {
  const sql = readFileSync(new URL('../supabase/migraciones/2026-12-09_funciones_codex.sql', import.meta.url), 'utf8');
  const f = sql.slice(sql.indexOf('function public.agregar_evidencias'), sql.indexOf('grant execute on function public.agregar_evidencias'));
  assert.match(f, /pg_advisory_xact_lock\(hashtext\('evidencias:' \|\| p_lugar\)\)/); assert.doesNotMatch(f, /delete from/i);
  assert.match(f, /'cita'/); assert.match(f, /'dato_proveedor'/);
  assert.match(sql, /drop function if exists public\.reemplazar_evidencias_fuentes/); assert.match(sql, /drop function if exists public\.reemplazar_evidencias\(/);
  assert.match(sql, /grant execute on function public\.agregar_evidencias\(text, jsonb\) to service_role/);
});
prueba('IP privadas y reservadas', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', 'no-es-ip'])
    assert.equal(ipPrivada(ip), true, ip);
  for (const ip of ['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700::1111']) assert.equal(ipPrivada(ip), false, ip);
});
const resp = (status, headers = {}, body = '') => new Response(status === 204 || (status >= 300 && status < 400) ? null : body, { status, headers });
prueba('redirecciones a mano: cada salto se valida ANTES de conectar', async () => {
  const pedidos = [];
  const ir = async u => { pedidos.push(u); return u.startsWith('https://a.it/') ? resp(302, { location: 'http://169.254.169.254/latest' }) : resp(200, {}, 'x'); };
  assert.equal(await leerSeguro('https://a.it/', { ir }), null);
  assert.deepEqual(pedidos, ['https://a.it/'], 'nunca se pidió el destino interno');
  const ir2 = async u => (u === 'https://a.it/' ? resp(301, { location: '/b' }) : u === 'https://a.it/b' ? resp(302, { location: 'https://c.it/z' }) : resp(200, {}, 'ok'));
  const ok = await leerSeguro('https://a.it/', { ir: ir2 }); assert.equal(ok.url, 'https://c.it/z'); assert.equal(await ok.respuesta.text(), 'ok');
  assert.equal(await leerSeguro('https://a.it/', { ir: async () => resp(302, { location: 'https://a.it/' }) }), null, 'bucle: tope de saltos');
  assert.equal(await leerSeguro('https://a.it/', { ir: async () => resp(302, { location: 'https://dns.malo.it/' }), hostPublico: async h => h === 'a.it' }), null, 'el DNS del destino apunta a red privada');
  assert.equal(await leerSeguro('http://localhost/', { ir: async () => { throw new Error('no debía conectar'); } }), null);
});
prueba('el cuerpo se corta durante la descarga', async () => {
  const big = new Response('a'.repeat(5_000_000));
  assert.equal((await textoAcotado(big, 1000)).length, 1000);
  assert.equal(await textoAcotado(new Response('hola'), 1000), 'hola');
});
prueba('HTML → texto y fragmento contra el texto de la web', () => {
  const t = htmlATexto('<html><script>var x="oculto"</script><p>Cash&nbsp;only &amp; no <b>cards</b></p><style>p{}</style></html>');
  assert.equal(t, 'Cash only & no cards');
  assert.ok(!t.includes('oculto'));
  assert.equal(fragmentoLiteral('Cash only & no cards', t), true);
  assert.equal(fragmentoLiteral('CASH ONLY & no cards', t), false);
});
prueba('urlPublica rechaza localhost, IP y redes internas', () => {
  for (const u of ['http://localhost/x', 'http://127.0.0.1/', 'http://169.254.169.254/', 'http://10.0.0.5', 'file:///etc/passwd', 'http://servidor/', 'http://[::1]/', 'http://db.internal/'])
    assert.equal(urlPublica(u), null, u);
  assert.ok(urlPublica('https://www.trattoria.it/menu'));
});
prueba('enlace al menú: mismo dominio, no PDF ni imagen', () => {
  assert.equal(enlaceMenu('<a href="/menu">Menu</a>', 'https://t.it/'), 'https://t.it/menu');
  assert.equal(enlaceMenu('<a href="https://otro.com/menu">x</a>', 'https://t.it/'), null);
  assert.equal(enlaceMenu('<a href="/carta.pdf">x</a>', 'https://t.it/'), null);
});

// ---- Ronda 2 parte A (Codex): A9, A10, M2, M7 ----
import * as CL from '../supabase/functions/concierge/logica.js';
import * as TR from '../supabase/functions/concierge/transporte.js';
const fRes = [
  { id: 'resena1', tipo: 'resena', url: 'https://m/1', texto: 'We accept cash and cards. Many vegetarian options. No meat-free desserts.' },
  { id: 'web1', tipo: 'web_oficial', url: 'https://w/1', texto: 'Free cancellation up to 3 days before arrival. Booking is required. Cancellation policy: 3 days.' },
  { id: 'resena2', tipo: 'resena', url: 'https://m/2', texto: 'Solo contanti, niente carte. Vegetarian options are limited. Bookings open 30 days ahead.' },
];
const un = (campo, fuente_id, fragmento) => CL.construirFilas({ items: [{ campo, fuente_id, fragmento }], fuentes: fRes, lugar_id: 'g:x', ahora: AHORA });
prueba('A10 [ronda 5]: una cita negada, afirmativa o de cancelación se guarda IGUAL: como cita no verificada, sin hecho derivado', () => {
  for (const [campo, fuente, frag] of [['cita:pago', 'resena1', 'We accept cash and cards'], ['cita:pago', 'resena2', 'Solo contanti, niente carte'], ['cita:vegetariano', 'resena1', 'Many vegetarian options.'],
    ['cita:vegetariano', 'resena1', 'No meat-free desserts.'], ['cita:reservas', 'web1', 'Free cancellation up to 3 days before arrival.'], ['cita:reservas', 'resena2', 'Bookings open 30 days ahead.']]) {
    const r = un(campo, fuente, frag); assert.equal(r.filas.length, 1, frag);
    assert.deepEqual([r.filas[0].valor.tipo, r.filas[0].valor.verificado, r.filas[0].fragmento], ['cita', false, frag]);
    assert.equal(Object.keys(r.filas[0].valor).sort().join(), 'fecha_fuente,marca,tema,tipo,verificado');
  }
});
prueba('M2: al modelo solo viajan las preferencias alimentarias, no el JSON completo del perfil', () => {
  const perfiles = [{ rol: 'osv', respuestas: { op_comida: 'Carne', op_evito: 'Nada', conecta: { pagos: true, ubicacion: true }, mascota: 'Firulais', campo_futuro: 'SECRETO', op_moneda: 'MXN' } },
    { rol: 'lau', respuestas: { op_comida: 'Vegetariana', op_evito: 'Nada de mariscos', idioma: 'es', email: 'x@y.z' } }];
  const t = CL.preferenciasParaIa(perfiles);
  for (const malo of ['conecta', 'pagos', 'Firulais', 'SECRETO', 'MXN', 'x@y.z', 'idioma']) assert.ok(!t.includes(malo), malo);
  for (const bueno of ['osv', 'Carne', 'Vegetariana', 'Nada de mariscos']) assert.ok(t.includes(bueno), bueno);
  // v52: la respuesta retirada de «evito» (la de v51 y antes) no viaja al modelo; lo demás del perfil sí.
  const viejo = JSON.parse(CL.preferenciasParaIa([{ rol: 'lau', respuestas: { op_comida: 'Vegetariana', op_evito: 'No live seafood tanks' } }]));
  assert.deepEqual(viejo, [{ rol: 'lau', comida: 'Vegetariana' }]);
  assert.equal(CL.preferenciasParaIa(null), '[]');
  assert.doesNotMatch(readFileSync(new URL('../supabase/functions/concierge/index.ts', import.meta.url), 'utf8'), /JSON\.stringify\(perfiles/);
});
prueba('M7 [ronda 5]: las citas de fuentes incompletas no se usan, y nada se reemplaza (no existe la ruta que borraba)', () => {
  const filas = [{ fuente_url: 'u1' }, { fuente_url: 'u2' }];
  assert.deepEqual(CL.filasDeFuentesCompletas({ filas, incompletas: ['u1'] }), [{ fuente_url: 'u2' }]);
  const src = readFileSync(new URL('../supabase/functions/concierge/index.ts', import.meta.url), 'utf8');
  assert.match(src, /const \{ error: eFicha \} = await sb\.from\('lugares'\)\.upsert/); assert.match(src, /if \(eFicha\) throw/);
  assert.doesNotMatch(src, /reemplazar_evidencias/); assert.match(src, /rpc\('agregar_evidencias'/);
});
prueba('A9: IPv6 mapeada en hexadecimal, NAT64, 6to4, Teredo y rangos documentales también son privadas', () => {
  for (const ip of ['::ffff:7f00:1', '::ffff:a00:1', '0:0:0:0:0:ffff:7f00:1', '::ffff:c0a8:101', '::127.0.0.1', '0:0:0:0:0:0:0:1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:0:4136:e378:8000:63bf:3fff:fdd2', 'fec0::1', '[::1]', '255.255.255.255', '192.0.2.1', '198.51.100.7', '203.0.113.9', '192.88.99.1', '240.0.0.1', '100::1'])
    assert.equal(ipPrivada(ip), true, ip);
  for (const ip of ['8.8.8.8', '2606:4700::1111', '::ffff:808:808', '2a00:1450:4001:81b::200e']) assert.equal(ipPrivada(ip), false, ip);
});
prueba('A9: leerSeguro conecta a la IP validada (no resuelve de nuevo), valida cada salto y cancela el cuerpo de la redirección', async () => {
  const conexiones = []; let cancelado = 0;
  const resolver = async h => (h === 'a.it' ? ['93.184.216.34'] : h === 'rebind.it' ? ['10.0.0.5', '93.184.216.35'] : h === 'c.it' ? ['93.184.216.36'] : []);
  const ir = async (href, ip) => {
    conexiones.push([href, ip]);
    if (href === 'https://a.it/') { const body = new ReadableStream({ cancel() { cancelado++; } }); return new Response(body, { status: 302, headers: { location: 'https://c.it/z' } }); }
    return new Response('ok');
  };
  const r = await leerSeguro('https://a.it/', { resolver, ir });
  assert.deepEqual(conexiones, [['https://a.it/', '93.184.216.34'], ['https://c.it/z', '93.184.216.36']], 'cada salto va a la IP ya validada');
  assert.equal(cancelado, 1, 'el cuerpo de la redirección se cancela'); assert.equal(r.url, 'https://c.it/z');
  const mal = []; assert.equal(await leerSeguro('https://rebind.it/', { resolver, ir: async (h, ip) => { mal.push(ip); return new Response('x'); } }), null, 'si UNA de las IP es privada se rechaza el host');
  assert.deepEqual(mal, []);
  assert.equal(await leerSeguro('https://a.it:8080/', { resolver, ir }), null, 'solo puertos 80/443');
  assert.equal(await leerSeguro('https://sin-dns.it/', { resolver, ir }), null);
});
prueba('A9: el transporte anclado habla HTTP al IP validado con Host del nombre, y decodifica chunked', async () => {
  const enviado = []; let destino = null;
  const respuesta = 'HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nhola \r\n5\r\nmundo\r\n0\r\n\r\n';
  const conectar = async o => { destino = o; const datos = new TextEncoder().encode(respuesta); let usado = false; return { write: async b => { enviado.push(new TextDecoder().decode(b)); }, read: async () => { if (usado) return null; usado = true; return datos; }, close() {} }; };
  const r = await TR.pedirAnclado('https://trattoria.example/menu?x=1', '93.184.216.34', { conectar });
  assert.equal(r.status, 200); assert.equal(await r.text(), 'hola mundo');
  assert.deepEqual([destino.ip, destino.puerto, destino.tls, destino.servidor], ['93.184.216.34', 443, true, 'trattoria.example']);
  assert.match(enviado.join(''), /^GET \/menu\?x=1 HTTP\/1\.1\r\nHost: trattoria\.example\r\n/); assert.match(enviado.join(''), /Accept-Encoding: identity/);
  const r2 = await TR.pedirAnclado('http://a.it/', '93.184.216.34', { conectar: async o => { destino = o; const d = new TextEncoder().encode('HTTP/1.1 302 Found\r\nLocation: /b\r\nContent-Length: 0\r\n\r\n'); let u = false; return { write: async () => {}, read: async () => (u ? null : (u = true, d)), close() {} }; } });
  assert.equal(r2.status, 302); assert.equal(r2.headers.get('location'), '/b'); assert.equal(destino.puerto, 80); assert.equal(destino.tls, false);
});

await Promise.all(pend);
console.log(`ok ${n} pruebas`);
