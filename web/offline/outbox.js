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

export function crearOutbox({ almacen = null, enLinea = () => globalThis.navigator?.onLine !== false, reloj = { set: (f, ms) => setTimeout(f, ms), clear: id => clearTimeout(id) }, azar = Math.random, base = 2000, tope = 60000, alEnviar: alEnviarBase = null, dueno = null } = {}) {
  const alm = almacen || almacenIDB();
  const oyentes = new Set(); let sbActual = null, temporizador = null, intento = 0, vaciando = null, detenida = false, quitarOyentes = null;
  const DUENO = dueno == null ? null : String(dueno);
  const mia = e => (e.dueno ?? null) === DUENO; // sin dueño (null) solo ve lo que tampoco lo tiene: nunca lo de otra cuenta
  const todas = async () => (await alm.todos()).filter(mia);

  const avisar = async () => { const n = await pendientes(); oyentes.forEach(f => { try { f(n); } catch { } }); return n; };
  const pendientes = async () => (await todas()).filter(e => !e.fallo).length;
  const fallidos = async () => (await todas()).filter(e => e.fallo);
  const lista = async () => (await todas()).filter(e => !e.fallo); // lo que sigue por enviar, en orden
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
    e.seq = await alm.agregar(e);
    await avisar();
    return { cid: e.cid, fila };
  }

  const consulta = (sb, e) => {
    if (e.modo === 'rpc') return sb.rpc(e.tabla, e.fila);
    const q = sb.from(e.tabla);
    if (e.modo === 'delete') return q.delete().match(e.fila);
    if (e.modo === 'update') { const { id, ...resto } = e.fila; return q.update(resto).eq('id', id); }
    if (e.modo === 'insert') return q.insert(e.fila);
    return q.upsert(e.fila, { onConflict: e.onConflict || 'id', ...(e.ignorar ? { ignoreDuplicates: true } : {}) });
  };
  // Rechazos que en realidad dicen «ya estaba»: la llave repetida de un insert simple, o el texto pedido (p. ej. «ya está decidido»).
  const yaHecho = (e, error) => (e.modo === 'insert' && String(error.code) === '23505') || (!!e.hecho_si && new RegExp(e.hecho_si, 'i').test(String(error.message || '')));

  // Envía en orden. Devuelve { enviados, fallidos, pendientes, detenido }.
  function vaciar(sb = sbActual, { alEnviar = alEnviarBase } = {}) {
    if (vaciando) return vaciando;
    if (detenida) return Promise.resolve({ enviados: 0, fallidos: 0, pendientes: 0, detenido: true });
    sbActual = sb || sbActual;
    vaciando = (async () => {
      const r = { enviados: 0, fallidos: 0, pendientes: 0, detenido: false };
      if (!sbActual || !enLinea()) { r.pendientes = await pendientes(); r.detenido = true; if (r.pendientes) programar(); return r; }
      // Varias vueltas: lo que se encoló mientras se enviaba entra en la siguiente (así «Guardar» no deja nada atrás).
      for (let vuelta = 0; vuelta < 20 && !r.detenido; vuelta++) {
        if (detenida) { r.detenido = true; break; }
        const lote = (await todas()).filter(x => !x.fallo);
        if (!lote.length) break;
        for (const e of lote) {
          let error = null;
          try { const res = await consulta(sbActual, e); error = res.error; if (error && error.status === undefined && res.status !== undefined) error = { ...error, message: error.message, status: res.status }; } catch (x) { error = x; }
          if (error && yaHecho(e, error)) error = null;
          if (!error) { await alm.quitar(e.seq); r.enviados++; intento = 0; try { alEnviar?.(e); } catch { } continue; }
          if (esErrorDeRed(error) || detenida) { e.intentos++; await alm.guardar(e); r.detenido = true; break; }
          await alm.guardar({ ...e, fallo: String(error.message || error), intentos: e.intentos + 1 }); r.fallidos++;
        }
      }
      r.pendientes = await pendientes();
      if (r.detenido && !detenida) { programar(); } else { intento = 0; }
      await avisar();
      return r;
    })().finally(() => { vaciando = null; });
    return vaciando;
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

  async function descartarFallidos() { for (const e of await fallidos()) await alm.quitar(e.seq); await avisar(); }
  // Recuperación explícita de lo que no tiene dueño comprobable: solo a pedido de quien está en la sesión.
  async function adoptarHuerfanos() { for (const e of await huerfanos()) await alm.guardar({ ...e, dueno: DUENO }); await avisar(); }
  async function descartarHuerfanos() { for (const e of await huerfanos()) await alm.quitar(e.seq); await avisar(); }
  const suscribir = f => { oyentes.add(f); pendientes().then(f, () => { }); return () => oyentes.delete(f); };

  return { encolar, vaciar, iniciar, detener, pendientes, lista, fallidos, descartarFallidos, huerfanos, adoptarHuerfanos, descartarHuerfanos, suscribir, dueno: DUENO, texto: textoPendientes };
}
