// Transporte HTTP/1.1 ANCLADO a una IP ya validada (A9): la conexión efectiva va a `ip`, no a un nombre que se resuelva de nuevo.
// `conectar({ip, puerto, tls, servidor, registrar})` abre el socket (TCP a la IP; TLS verificado contra `servidor`, el nombre del sitio) y devuelve
// {write(bytes), read() → bytes|null, close()}. En Deno: Deno.connect + Deno.startTls (ver index.ts). Aquí no hay red: se prueba con uno simulado.
// [ronda 5] `registrar(cerrar)`: cada recurso que conectar abre (el TCP ANTES del TLS) se registra; al vencer el plazo o en cualquier error se cierran
// TODOS, también si el TLS sigue pendiente. El plazo de DNS lo pone `conPlazo` (index.ts) con el MISMO límite total.
const enc = new TextEncoder(), dec = new TextDecoder();
const SIN_CUERPO = s => s < 200 || s === 204 || s === 205 || s === 304;

function unir(a, b) { const x = new Uint8Array(a.length + b.length); x.set(a); x.set(b, a.length); return x; }
function buscar(buf, aguja, desde = 0) { outer: for (let i = desde; i <= buf.length - aguja.length; i++) { for (let j = 0; j < aguja.length; j++) if (buf[i + j] !== aguja[j]) continue outer; return i; } return -1; }
const CRLF2 = enc.encode('\r\n\r\n'), CRLF = enc.encode('\r\n');
const CAMPO_TRAILER = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+:[\t\x20-\x7e\x80-\xff]*$/;

// Promesa con plazo: rechaza al vencer `ms` (y limpia su reloj). Sirve para el DNS, que va antes de pedirAnclado.
export function conPlazo(promesa, ms) {
  let reloj;
  const vence = new Promise((_, no) => { reloj = setTimeout(() => no(new Error('plazo vencido')), Math.max(0, ms)); });
  return Promise.race([Promise.resolve(promesa), vence]).finally(() => clearTimeout(reloj));
}

export async function pedirAnclado(href, ip, { conectar, ms = 8000, ua = 'Mozilla/5.0 (Insieme)' }) {
  const u = new URL(href), tls = u.protocol === 'https:';
  // El plazo cubre TODO desde ANTES de conectar: conexión, cabeceras y cuerpo. Al vencer cierra la conexión y hace fallar cualquier espera pendiente (también una que nunca responda).
  let cerrado = false, reloj = null, vence, conn = null;
  const abiertos = []; // closers de todo lo que conectar abrió (TCP, TLS): se cierran todos al terminar, fallar o vencer
  const registrar = c => { if (typeof c !== 'function') return; if (cerrado) { try { c(); } catch { /* ya cerrado */ } } else abiertos.push(c); };
  const vencido = new Promise((_, no) => { vence = no; }); vencido.catch(() => {});
  const cerrar = () => { if (!cerrado) { cerrado = true; clearTimeout(reloj); try { conn?.close(); } catch { /* ya cerrado */ } for (const c of abiertos.splice(0)) { try { c(); } catch { /* ya cerrado */ } } } };
  reloj = setTimeout(() => { vence(new Error('plazo vencido')); cerrar(); }, ms);
  const abriendo = Promise.resolve().then(() => conectar({ ip, puerto: Number(u.port) || (tls ? 443 : 80), tls, servidor: u.hostname, registrar }));
  abriendo.then(c => { if (cerrado) { try { c.close(); } catch { /* ya cerrado */ } } }, () => {}); // una conexión que llega tarde se cierra
  try { conn = await Promise.race([abriendo, vencido]); } catch (e) { cerrar(); throw e; }
  const leer = () => Promise.race([conn.read(), vencido]);
  try {
    await Promise.race([conn.write(enc.encode(`GET ${u.pathname}${u.search} HTTP/1.1\r\nHost: ${u.host}\r\nUser-Agent: ${ua}\r\nAccept: text/html,*/*;q=0.5\r\nAccept-Encoding: identity\r\nConnection: close\r\n\r\n`)), vencido]);
    let buf = new Uint8Array(0), fin;
    while ((fin = buscar(buf, CRLF2)) < 0) { const c = await leer(); if (!c) throw new Error('respuesta incompleta'); buf = unir(buf, c); if (buf.length > 65536) throw new Error('cabecera demasiado grande'); }
    const [linea, ...hs] = dec.decode(buf.subarray(0, fin)).split('\r\n');
    const status = Number(linea.match(/^HTTP\/1\.[01] (\d{3})/)?.[1]); if (!status) throw new Error('respuesta no HTTP');
    const headers = new Headers(); for (const h of hs) { const i = h.indexOf(':'); if (i > 0) headers.append(h.slice(0, i).trim(), h.slice(i + 1).trim()); }
    let resto = buf.subarray(fin + 4);
    if (SIN_CUERPO(status) || (status >= 300 && status < 400 && !headers.get('transfer-encoding') && headers.get('content-length') === '0')) { cerrar(); return new Response(null, { status: status < 200 ? 502 : status, headers }); }
    // Transfer-Encoding: ausente o EXACTAMENTE «chunked». Cualquier otro valor («x-chunked», «gzip, chunked») es una respuesta que no se entiende: error.
    const te = headers.get('transfer-encoding');
    if (te != null && te.trim().toLowerCase() !== 'chunked') throw new Error('Transfer-Encoding no admitido');
    const chunked = te != null;
    // Content-Length exacto: un solo valor, solo dígitos. Con menos bytes que los anunciados la respuesta está truncada: error, no un fin normal.
    let restante = Infinity;
    if (!chunked && headers.has('content-length')) { const v = headers.get('content-length').trim(); if (!/^\d{1,12}$/.test(v)) throw new Error('Content-Length inválido'); restante = Number(v); }
    const conLargo = Number.isFinite(restante);
    const fin_ = (ctl) => { ctl.close(); cerrar(); };
    const truncado = (ctl) => { cerrar(); ctl.error(new Error('cuerpo incompleto')); };
    let tam = -1; // chunked: bytes pendientes del trozo actual (-1 = hay que leer la línea de tamaño)
    const cuerpo = new ReadableStream({
      async pull(ctl) {
        try {
          for (;;) {
            if (!chunked) {
              if (restante <= 0) { fin_(ctl); return; }
              if (resto.length) { const t = resto.subarray(0, Math.min(resto.length, restante)); restante -= t.length; resto = new Uint8Array(0); ctl.enqueue(t.slice()); return; }
              const c = await leer(); if (!c) { if (conLargo) truncado(ctl); else fin_(ctl); return; } resto = c; continue;
            }
            if (tam === -1) {
              const i = buscar(resto, CRLF);
              if (i < 0) { const c = await leer(); if (!c) { truncado(ctl); return; } resto = unir(resto, c); continue; }
              const hex = dec.decode(resto.subarray(0, i)); if (!/^[0-9a-fA-F]{1,8}$/.test(hex)) throw new Error('chunk inválido'); // sin extensiones: cliente estricto
              tam = parseInt(hex, 16);
              resto = resto.subarray(i + 2);
              if (tam === 0) { // fin del cuerpo: CRLF final, o trailers BIEN FORMADOS y CRLF final; si no, la respuesta está incompleta o malformada
                for (;;) {
                  if (resto.length >= 2 && resto[0] === 13 && resto[1] === 10) break;
                  const k = buscar(resto, CRLF2);
                  if (k >= 0) { for (const l of dec.decode(resto.subarray(0, k)).split('\r\n')) if (!CAMPO_TRAILER.test(l)) throw new Error('trailer inválido'); break; }
                  if (resto.length > 16384) throw new Error('trailer demasiado grande');
                  const c = await leer(); if (!c) { truncado(ctl); return; } resto = unir(resto, c);
                }
                fin_(ctl); return;
              }
            }
            if (resto.length === 0) { const c = await leer(); if (!c) { truncado(ctl); return; } resto = c; continue; }
            const t = resto.subarray(0, Math.min(resto.length, tam)); tam -= t.length; resto = resto.subarray(t.length);
            if (tam === 0) { // se consume el CRLF que cierra el trozo (puede venir en la siguiente lectura)
              while (resto.length < 2) { const c = await leer(); if (!c) { truncado(ctl); return; } resto = unir(resto, c); }
              if (resto[0] !== 13 || resto[1] !== 10) throw new Error('delimitador de trozo inválido');
              resto = resto.subarray(2); tam = -1;
            }
            if (t.length) { ctl.enqueue(t.slice()); return; }
          }
        } catch (e) { cerrar(); ctl.error(e); }
      },
      cancel() { cerrar(); },
    });
    return new Response(cuerpo, { status, headers });
  } catch (e) { cerrar(); throw e; }
}
