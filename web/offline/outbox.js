// Cola sin señal (outbox). Lógica pura: sin DOM; el almacén y el reloj se inyectan.
// Cada cambio se guarda en IndexedDB con un id de cliente (cid) y un id de fila (uuid) para que reintentar nunca duplique.
// Orden FIFO global (y por lo tanto por tabla). Un error de red detiene el vaciado y reintenta con espera exponencial;
// un error permanente (restricción, RLS, dato inválido) manda la entrada a «fallidos» para no bloquear a las demás.
// Por identidad (prueba 5 de ACEPTACION_100): cada entrada lleva el `dueno` (user_id) de quien la escribió. Una cola solo
// ve, envía y cuenta las de su dueño; lo de otra cuenta espera a que esa cuenta vuelva. Lo que no tiene dueño comprobable
// (colas anteriores a esta versión) se conserva y solo se adopta o descarta a pedido (huerfanos / adoptarHuerfanos).
// Modos: upsert (con onConflict o por id), update, delete, insert (sin upsert: la llave repetida cuenta como hecha) y rpc.

export const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

// ---- almacenes ----
export function almacenMemoria() {
  let seq = 0; const m = new Map();
  const ord = () => [...m.values()].sort((a, b) => a.seq - b.seq).map(x => structuredClone(x));
  return {
    async agregar(e) { e = { ...e, seq: ++seq }; m.set(e.seq, structuredClone(e)); return e.seq; },
    async todos() { return ord(); },
    async quitar(s) { m.delete(s); },
    async guardar(e) { if (m.has(e.seq)) m.set(e.seq, structuredClone(e)); },
  };
}

// IndexedDB nativo. `idb` es indexedDB (o fake-indexeddb en pruebas).
export function almacenIDB(idb = globalThis.indexedDB, nombre = 'it27-outbox', tienda = 'cola') {
  const abrir = () => new Promise((ok, mal) => {
    const r = idb.open(nombre, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(tienda, { keyPath: 'seq', autoIncrement: true });
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  let dbP; const db = () => dbP ||= abrir();
  const tx = async (modo, f) => { const d = await db(); return new Promise((ok, mal) => { const t = d.transaction(tienda, modo), s = t.objectStore(tienda), q = f(s); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => mal(t.error); }); };
  return {
    agregar: e => { const { seq, ...x } = e; return tx('readwrite', s => s.add(x)); },
    todos: () => tx('readonly', s => s.getAll()).then(xs => xs.sort((a, b) => a.seq - b.seq)),
    quitar: s => tx('readwrite', t => t.delete(s)),
    guardar: e => tx('readwrite', s => s.put(e)),
  };
}

// ¿El error es de conectividad (reintentable) o permanente?
export function esErrorDeRed(err) {
  if (!err) return false;
  const st = err.status ?? err.statusCode;
  if (st === 401 || /jwt expired|PGRST30[123]/i.test(`${err.code || ''} ${err.message || ''}`)) return true; // sesión por renovar: no es un rechazo definitivo
  if (st === 0 || st === 408 || st === 425 || st === 429 || st >= 500) return true;
  if (st >= 400) return false;
  if (err.code && /^(PGRST|2|4|P0)/.test(String(err.code)) ) return false; // SQLSTATE o PostgREST: permanente
  const t = String(err.message || err);
  return /fetch|network|failed|load failed|timeout|offline|abort|conexi/i.test(t) || err.name === 'TypeError' || err.name === 'AbortError';
}

export const esperaMs = (intento, base = 2000, tope = 60000, azar = Math.random) => Math.min(tope, base * 2 ** intento) * (0.75 + azar() * 0.5);
export const textoPendientes = (n, idioma = 'es') => n <= 0 ? '' : idioma === 'en' ? `${n} ${n === 1 ? 'change' : 'changes'} to send` : `${n} ${n === 1 ? 'cambio' : 'cambios'} por enviar`;

// ---- Edición simultánea (LED-004) ----
// Al editar una fila que ya existe se guarda `base`: el `editado` que tenía la fila al leerla (lo sella el servidor con
// private.sello en cada UPDATE) y el valor leído de cada campo que se manda. La actualización solo se aplica si la fila
// sigue igual (`editado = base.editado`, y `borrado is null` si estaba viva); si no coincide, no se escribe nada: se relee la
// fila y se fusiona campo por campo. Lo que solo cambió uno de los dos se aplica solo; lo que cambiaron ambos con valores
// distintos, o una fila que el otro quitó, queda como `conflicto` para que la persona decida. Nada se pisa en silencio.
const RE_HORA = /^(\d{1,2}):(\d{2})(?::00(?:\.0+)?)?$/;
const RE_TS = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/i;
const ordenar = v => Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenar(v[k])])) : v;
// Mismo dato aunque llegue con otra forma: vacío = null, «15:20» = «15:20:00», la misma hora en «…Z» o «…+00:00», «12.50» = 12.5.
export function normValor(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'string') {
    const t = v.trim(); if (!t) return null;
    const h = RE_HORA.exec(t); if (h) return h[1].padStart(2, '0') + ':' + h[2];
    if (RE_TS.test(t)) { const n = Date.parse(t.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')); if (!Number.isNaN(n)) return 'ts:' + n; }
    if (/^-?\d+(?:\.\d+)?$/.test(t)) return Number(t);
    return t;
  }
  if (typeof v === 'object') return JSON.stringify(ordenar(v));
  return v;
}
export const igualValor = (a, b) => normValor(a) === normValor(b);
// Lo que se leyó de la fila antes de editarla (solo los campos que se mandan). Sin `editado` no hay con qué comparar: null.
export function baseDe(leida, fila) {
  if (!leida || leida.editado == null) return null;
  const campos = {}; for (const k of Object.keys(fila || {})) if (k !== 'id') campos[k] = leida[k] ?? null;
  // rev: la base ya tiene la columna base_editado (R9): se manda para que el servidor también rechace una revisión vieja.
  return { editado: leida.editado, campos, vivo: 'borrado' in leida && !('borrado' in (fila || {})), ...('base_editado' in leida ? { rev: true } : {}) };
}
// Fusión de tres vías: base (lo leído), mio (lo que mando), actual (lo que hay ahora en el servidor).
export function fusionar(base, mio, actual) {
  const enviar = {}, choques = [], b = base?.campos || {};
  for (const [k, v] of Object.entries(mio || {})) {
    if (k === 'id') continue;
    const s = actual?.[k];
    if (igualValor(v, s)) continue; // ya está así
    if (k in b && igualValor(v, b[k])) continue; // yo no lo cambié: se queda lo del otro
    if (k in b && igualValor(s, b[k])) { enviar[k] = v; continue; } // solo yo lo cambié
    choques.push({ campo: k, base: b[k] ?? null, mio: v ?? null, suyo: s ?? null });
  }
  return { enviar, choques, borradoPorOtro: !!actual?.borrado && !('borrado' in (mio || {})) };
}
const filaDe = e => `${e.tabla}|${e.fila?.id}`;

// v53 (OFF-04): navigator.onLine ya no bloquea el envío: en iOS/Android puede quedarse en «sin red» con internet bueno. Siempre se intenta;
// sin red de verdad el intento falla al instante y se reintenta con la espera de siempre. (`enLinea` se acepta y se ignora, por compatibilidad.)
// v53 (OFF-03): cada petición tiene un tope (`tiempoMax`): una que nunca contesta cuenta como error de red y no detiene la cola para siempre.
// `motivo()` dice por qué se detuvo el último envío: 'tiempo' (el servidor no contestó a tiempo), 'sesion' (401/JWT), 'servidor' (5xx, 429) o 'red'.
export const TIEMPO_MAX_MS = 15000;
export function motivoDe(err) {
  if (!err) return null;
  const st = err.status ?? err.statusCode, t = `${err.code || ''} ${err.message || ''}`;
  if (err.tiempo || err.name === 'TimeoutError' || /tiempo de espera|timed? ?out/i.test(t)) return 'tiempo';
  if (st === 401 || /jwt expired|PGRST30[123]/i.test(t)) return 'sesion';
  if (st === 408) return 'tiempo';
  if (st === 429 || st >= 500) return 'servidor';
  return 'red';
}
export function crearOutbox({ almacen = null, reloj = { set: (f, ms) => setTimeout(f, ms), clear: id => clearTimeout(id) }, azar = Math.random, base = 2000, tope = 60000, alEnviar: alEnviarBase = null, dueno = null, tiempoMax = TIEMPO_MAX_MS } = {}) {
  const alm = almacen || almacenIDB();
  const oyentes = new Set(); let sbActual = null, temporizador = null, intento = 0, vaciando = null, detenida = false, quitarOyentes = null, motivo = null;
  // Una consulta con tope: se le pasa la señal de corte (supabase-js la respeta) y, por si el cliente no la soporta, también gana el reloj.
  const conTope = q => {
    if (!(tiempoMax > 0)) return q;
    let corte = null, t = null; try { corte = new AbortController(); if (typeof q?.abortSignal === 'function') q = q.abortSignal(corte.signal); } catch { }
    const plazo = new Promise((_, mal) => { t = setTimeout(() => { try { corte?.abort(); } catch { } mal({ name: 'AbortError', tiempo: true, message: 'Sin respuesta del servidor (tiempo de espera)' }); }, tiempoMax); });
    return Promise.race([Promise.resolve(q), plazo]).finally(() => clearTimeout(t));
  };
  const DUENO = dueno == null ? null : String(dueno);
  const mia = e => (e.dueno ?? null) === DUENO; // sin dueño (null) solo ve lo que tampoco lo tiene: nunca lo de otra cuenta
  const todas = async () => (await alm.todos()).filter(mia);

  const avisar = async () => { const n = await pendientes(); oyentes.forEach(f => { try { f(n); } catch { } }); return n; };
  const pendientes = async () => (await todas()).filter(e => !e.fallo).length;
  const fallidos = async () => (await todas()).filter(e => e.fallo);
  const lista = async () => (await todas()).filter(e => !e.fallo && !e.conflicto); // lo que sigue por enviar, en orden
  const conflictos = async () => (await todas()).filter(e => e.conflicto && !e.fallo); // esperan una decisión de la persona (cuentan como pendientes)
  // Sin dueño comprobable: solo existen para una cola CON dueño (la que no lo tiene las ve como propias).
  const huerfanos = async () => DUENO == null ? [] : (await alm.todos()).filter(e => e.dueno == null);

  // tabla, fila, onConflict como en escribe(). opciones.existe: la fila ya existe (cambio parcial => UPDATE).
  // Si la fila es nueva y no trae id, se le pone un uuid ahora, para que cada reintento sea el mismo upsert.
  async function encolar(tabla, fila, onConflict = null, opciones = {}) {
    fila = { ...fila };
    if (detenida) throw new Error('Cola detenida: hace falta iniciar sesión');
    let modo;
    if (opciones.rpc) modo = 'rpc'; // tabla = nombre de la función; fila = sus argumentos
    else if (opciones.borrar) modo = 'delete'; // fila = lo que se busca (p. ej. {slot_id, lugar_id, rol}); no lleva id nuevo
    else if (opciones.insertar) modo = 'insert'; // sin upsert (no hay permiso de UPDATE): un reintento que choca con la llave ya estaba hecho
    else if (onConflict) modo = 'upsert';
    else if (fila.id !== undefined && opciones.existe) modo = 'update';
    else { if (fila.id === undefined) fila.id = uuid(); modo = 'upsert'; }
    const e = { cid: uuid(), tabla, fila, onConflict: onConflict || null, modo, t: new Date().toISOString(), intentos: 0, dueno: DUENO };
    if (opciones.ignorar) e.ignorar = true; // upsert sin DO UPDATE (ignoreDuplicates)
    if (opciones.hechoSi) e.hecho_si = String(opciones.hechoSi); // un rechazo con este texto significa «ya estaba hecho»
    if (modo === 'update' && opciones.base) e.base = structuredClone(opciones.base); // lo leído al editar: viaja con la entrada aunque no haya señal
    if (modo === 'upsert' && opciones.devolver) e.devolver = true; // pedir la fila guardada (trae el `editado` del servidor)
    e.seq = await alm.agregar(e);
    await avisar();
    return { cid: e.cid, fila };
  }

  const consulta = (sb, e) => {
    if (e.modo === 'rpc') return sb.rpc(e.tabla, e.fila);
    const q = sb.from(e.tabla);
    if (e.modo === 'delete') return q.delete().match(e.fila);
    if (e.modo === 'update') {
      const { id, ...resto } = e.fila; let u = q.update(e.base?.rev && e.base.editado != null ? { ...resto, base_editado: e.base.editado } : resto).eq('id', id);
      if (!e.base) return u;
      if (e.base.editado != null) u = u.eq('editado', e.base.editado); // solo si nadie la cambió desde que se leyó
      if (e.base.vivo) u = u.is('borrado', null); // y si sigue sin quitar
      return u.select();
    }
    if (e.modo === 'insert') return q.insert(e.fila);
    const up = q.upsert(e.fila, { onConflict: e.onConflict || 'id', ...(e.ignorar ? { ignoreDuplicates: true } : {}) });
    return e.devolver ? up.select() : up;
  };
  // Rechazos que en realidad dicen «ya estaba»: la llave repetida de un insert simple, o el texto pedido (p. ej. «ya está decidido»).
  const yaHecho = (e, error) => (e.modo === 'insert' && String(error.code) === '23505') || (!!e.hecho_si && new RegExp(e.hecho_si, 'i').test(String(error.message || '')));

  // Envía en orden. Devuelve { enviados, fallidos, pendientes, detenido }.
  function vaciar(sb = sbActual, { alEnviar = alEnviarBase } = {}) {
    if (vaciando) return vaciando;
    if (detenida) return Promise.resolve({ enviados: 0, fallidos: 0, pendientes: 0, detenido: true });
    sbActual = sb || sbActual;
    vaciando = (async () => {
      const r = { enviados: 0, fallidos: 0, pendientes: 0, detenido: false, conflictos: 0 };
      const bloqueadas = new Set(); // filas con un choque sin decidir: lo que sigue de esa fila no se manda antes
      if (!sbActual) { r.pendientes = await pendientes(); r.detenido = true; if ((await lista()).length) programar(); return r; }
      // Varias vueltas: lo que se encoló mientras se enviaba entra en la siguiente (así «Guardar» no deja nada atrás).
      for (let vuelta = 0; vuelta < 20 && !r.detenido; vuelta++) {
        if (detenida) { r.detenido = true; break; }
        const lote = (await todas()).filter(x => !x.fallo && !x.conflicto);
        if (!lote.length || lote.every(x => x.modo === 'update' && bloqueadas.has(filaDe(x)))) break;
        for (const c of await conflictos()) bloqueadas.add(filaDe(c));
        for (const e of lote) {
          if (e.conflicto || (e.modo === 'update' && bloqueadas.has(filaDe(e)))) { if (e.modo === 'update') bloqueadas.add(filaDe(e)); continue; } // la misma fila espera a que se decida su choque
          let error = null, datos = null, fusion = null;
          try { const res = await conTope(consulta(sbActual, e)); error = res.error; datos = res.data; if (error && error.status === undefined && res.status !== undefined) error = { ...error, message: error.message, status: res.status }; } catch (x) { error = x; }
          if (error && yaHecho(e, error)) error = null;
          // El servidor rechazó la revisión vieja (PT409): es el mismo caso que «nadie coincidió»: se relee y se fusiona o se pregunta.
          if (error && e.modo === 'update' && e.base && (String(error.code) === 'PT409' || /mientras lo editabas/.test(String(error.message || '')))) { error = null; datos = []; }
          if (!error && e.modo === 'update' && e.base && Array.isArray(datos) && !datos.length) { // nadie coincidió: el otro la cambió o la quitó
            const ch = await resolverChoque(sbActual, e);
            if (ch.conflicto) { await alm.guardar({ ...e, conflicto: ch.conflicto, intentos: e.intentos + 1 }); bloqueadas.add(filaDe(e)); r.conflictos++; continue; }
            if (ch.error) error = ch.error; else { datos = ch.data; fusion = ch.fusion; }
          }
          if (!error) { await alm.quitar(e.seq); r.enviados++; intento = 0; try { alEnviar?.(e, Array.isArray(datos) ? datos : null, fusion); } catch { } continue; }
          if (esErrorDeRed(error) || detenida || error?.reintentar) { e.intentos++; await alm.guardar(e); r.detenido = true; r.motivo = motivoDe(error); break; }
          await alm.guardar({ ...e, fallo: String(error.message || error), intentos: e.intentos + 1 }); r.fallidos++;
        }
      }
      r.pendientes = await pendientes();
      motivo = r.detenido ? (r.motivo || motivo) : null;
      if (r.detenido && !detenida) { programar(); } else { intento = 0; }
      await avisar();
      return r;
    })().finally(() => { vaciando = null; });
    return vaciando;
  }

  // Relee la fila y fusiona. Devuelve { data, fusion } si quedó guardado, { conflicto } si hace falta decidir, o { error }.
  async function resolverChoque(sb, e) {
    const { id, ...mio } = e.fila;
    for (let i = 0; i < 3; i++) {
      let lec; try { lec = await conTope(sb.from(e.tabla).select('*').eq('id', id).maybeSingle()); } catch (x) { return { error: x }; }
      if (lec.error) return { error: lec.error };
      const actual = lec.data;
      if (!actual) return { conflicto: { tipo: 'no_existe', servidor: null, enviar: mio, choques: [] } }; // v53 (OFF-01): lo que no se aplicó, para poder decirlo
      const f = fusionar(e.base, mio, actual);
      if (f.borradoPorOtro) { const b = e.base?.campos || {}; return { conflicto: { tipo: 'borrado', servidor: actual, enviar: Object.fromEntries(Object.entries(mio).filter(([k, v]) => !(k in b) || !igualValor(v, b[k]))), choques: [] } }; } // todo lo que yo cambié, para enseñarlo y poder restaurarlo
      if (f.choques.length) return { conflicto: { tipo: 'campos', servidor: actual, enviar: f.enviar, choques: f.choques } };
      if (!Object.keys(f.enviar).length) return { data: [actual], fusion: { servidor: actual, enviados: [] } }; // lo mío ya estaba: nada que escribir
      let u = sb.from(e.tabla).update('base_editado' in actual && actual.editado != null ? { ...f.enviar, base_editado: actual.editado } : f.enviar).eq('id', id);
      if (actual.editado != null) u = u.eq('editado', actual.editado);
      if ('borrado' in actual && !('borrado' in f.enviar)) u = u.is('borrado', null);
      let w; try { w = await conTope(u.select()); } catch (x) { return { error: x }; }
      if (w.error) return { error: w.error };
      if (Array.isArray(w.data) && w.data.length) return { data: w.data, fusion: { servidor: actual, enviados: Object.keys(f.enviar) } };
      // alguien escribió entre la lectura y la escritura: otra vuelta
    }
    return { error: { status: 409, message: 'choque repetido', reintentar: true } };
  }
  // La persona decidió un choque. `fila` = { id, ...campos que se quedan como los suyos } o null para quedarse con lo del otro.
  // La entrada vuelve a la cola en su mismo lugar, comparada contra la fila que se le enseñó (si cambió otra vez, vuelve a preguntar).
  async function resolverConflicto(cid, fila) {
    const e = (await todas()).find(x => x.cid === cid && x.conflicto); if (!e) return false;
    const sv = e.conflicto.servidor;
    if (!fila || !sv || Object.keys(fila).filter(k => k !== 'id').length === 0) await alm.quitar(e.seq);
    else { const n = { ...e, fila: { ...fila, id: e.fila.id }, base: baseDe(sv, fila), intentos: 0 }; delete n.conflicto; await alm.guardar(n); }
    await avisar(); return true;
  }

  function programar() {
    if (temporizador != null || detenida) return;
    const ms = esperaMs(intento++, base, tope, azar);
    temporizador = reloj.set(() => { temporizador = null; if (!detenida) vaciar(); }, ms);
  }

  // Conecta online y visibilitychange. `ventana` es window en la app (o un objeto con addEventListener en pruebas).
  function iniciar(sb, ventana = globalThis, documento = globalThis.document) {
    if (detenida) return () => { };
    sbActual = sb;
    const ya = () => { intento = 0; if (temporizador != null) { reloj.clear(temporizador); temporizador = null; } vaciar(); };
    const vis = () => { if (!documento || documento.visibilityState === 'visible') ya(); };
    ventana?.addEventListener?.('online', ya); documento?.addEventListener?.('visibilitychange', vis);
    ya();
    quitarOyentes = () => { ventana?.removeEventListener?.('online', ya); documento?.removeEventListener?.('visibilitychange', vis); if (temporizador != null) { reloj.clear(temporizador); temporizador = null; } };
    return quitarOyentes;
  }
  // Al salir de la sesión: sin oyentes, sin reintentos y sin envíos. Lo pendiente queda guardado con su dueño.
  function detener() {
    detenida = true; quitarOyentes?.(); quitarOyentes = null;
    if (temporizador != null) { reloj.clear(temporizador); temporizador = null; }
    oyentes.clear();
  }

  // Borrar la cuenta: lo que quedaba por enviar era de esa cuenta y ya no tiene a dónde ir.
  async function descartarTodo() { for (const e of await todas()) await alm.quitar(e.seq); await avisar(); }
  // Lo que el servidor rechazó se queda en el teléfono hasta que la persona lo corrige, lo intenta otra vez o lo descarta: cada uno por separado.
  const fallido = async cid => (await fallidos()).find(e => e.cid === cid);
  async function descartarFallido(cid) { const e = await fallido(cid); if (!e) return false; await alm.quitar(e.seq); await avisar(); return true; }
  async function reintentarFallido(cid) { const e = await fallido(cid); if (!e) return false; const { fallo, ...n } = e; await alm.guardar({ ...n, intentos: 0 }); await avisar(); return true; }
  async function descartarFallidos() { for (const e of await fallidos()) await alm.quitar(e.seq); await avisar(); }
  // Recuperación explícita de lo que no tiene dueño comprobable: solo a pedido de quien está en la sesión.
  async function adoptarHuerfanos() { for (const e of await huerfanos()) await alm.guardar({ ...e, dueno: DUENO }); await avisar(); }
  async function descartarHuerfanos() { for (const e of await huerfanos()) await alm.quitar(e.seq); await avisar(); }
  const suscribir = f => { oyentes.add(f); pendientes().then(f, () => { }); return () => oyentes.delete(f); };

  return { encolar, vaciar, iniciar, detener, motivo: () => motivo, pendientes, lista, fallidos, conflictos, resolverConflicto, descartarFallido, reintentarFallido, descartarFallidos, descartarTodo, huerfanos, adoptarHuerfanos, descartarHuerfanos, suscribir, dueno: DUENO, texto: textoPendientes };
}
