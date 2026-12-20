// Boletos sin señal: el archivo (PDF o imagen con el QR) vive en IndexedDB del teléfono, por cuenta.
// Base 'insieme-boletos', llave (usuario_id, reserva_id): dos cuentas en el mismo navegador no se ven.
// Sin red: todo es local. Se guarda ArrayBuffer (más fiable que Blob en Safari) y se reconstruye el Blob al abrir.

export const TIPOS = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
export const MAX_BYTES = 15 * 1024 * 1024;
const BD = 'insieme-boletos', TIENDA = 'boletos';

let usuario = null, dbP = null; const urls = new Set();
// Única fuente de la separación por identidad: toda llave y todo filtro pasan por aquí.
const dueno = () => usuario;

const abrirBD = () => dbP ||= new Promise((ok, mal) => {
  const q = indexedDB.open(BD, 1);
  q.onupgradeneeded = () => { const s = q.result.createObjectStore(TIENDA, { keyPath: ['usuario_id', 'reserva_id'] }); s.createIndex('usuario', 'usuario_id'); };
  q.onsuccess = () => ok(q.result); q.onerror = () => { dbP = null; mal(q.error); };
});
// Cada operación captura el dueño al empezar y lo verifica de nuevo justo antes de tocar la base (dentro de la
// transacción, sin esperas de por medio) y antes de devolver datos: si cambió de cuenta, aborta.
class CuentaCambio extends Error { constructor() { super('La cuenta cambió durante la operación: se canceló.'); this.name = 'CuentaCambio'; } }
const tx = async (modo, f, dueno0) => { const d = await abrirBD(); if (dueno0 !== undefined && dueno() !== dueno0) throw new CuentaCambio(); return new Promise((ok, mal) => { const t = d.transaction(TIENDA, modo), r = f(t.objectStore(TIENDA)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(t.error); }); };
const exige = () => { if (dueno() == null) throw new Error('Boletos cerrados: llama a abrirBoletos(usuario_id) primero.'); };
/** Cuenta con la que se sirven los boletos ahora (para que la UI ignore eventos de una cuenta anterior), o null. */
export const usuarioActual = () => usuario;

export async function abrirBoletos(usuario_id) {
  if (usuario_id == null || usuario_id === '') throw new Error('Falta usuario_id.');
  if (usuario !== String(usuario_id)) liberar();
  usuario = String(usuario_id); await abrirBD(); return true;
}
function liberar() { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); }
export function cerrarBoletos() { liberar(); usuario = null; } // no borra nada: solo deja de servir

// codigo: el código de reserva vigente al guardar (opcional). Si no se pasa, el registro no lleva la llave y se trata como «no se anotó» (archivos viejos).
// R5-5: el tipo lo dice el nombre del archivo, no su contenido. Antes de guardar se comprueba que de verdad sea un PDF o una imagen que se puede abrir:
// un boleto dañado se descubre al guardarlo, no en la puerta. Devuelve null si está bien o el motivo.
const DANADO = 'El archivo está dañado o no es un PDF ni una imagen. Descárgalo otra vez y vuelve a elegirlo.';
export async function archivoDanado(datos, tipo) {
  const b = new Uint8Array(datos), txt = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  if (tipo === 'application/pdf') {
    // R6-3: además de la cabecera, un PDF completo trae su cierre (%%EOF o startxref); uno cortado o relleno de bytes sueltos no.
    if (!txt(0, Math.min(1024, b.length)).includes('%PDF-')) return DANADO;
    const todo = new TextDecoder('latin1').decode(b);
    return todo.includes('%%EOF') || todo.includes('startxref') ? null : DANADO;
  }
  const firma = (b[0] === 0x89 && txt(1, 3) === 'PNG') || (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) || (txt(0, 4) === 'RIFF' && txt(8, 4) === 'WEBP');
  if (!firma) return DANADO;
  if (typeof createImageBitmap === 'function' && typeof Blob === 'function') {
    try { (await createImageBitmap(new Blob([datos], { type: tipo }))).close?.(); } catch { return DANADO; }
  }
  return null;
}

export async function guardarBoleto({ reserva_id, d, titulo, archivo, tipo, codigo } = {}) {
  exige(); const yo = dueno();
  if (reserva_id == null || reserva_id === '') throw new Error('Falta reserva_id.');
  const t = tipo || archivo?.type;
  if (!archivo || typeof archivo.arrayBuffer !== 'function') throw new Error('Falta el archivo.');
  if (!TIPOS.includes(t)) throw new Error(`Tipo no permitido (${t || 'desconocido'}). Solo PDF, PNG, JPEG o WebP.`);
  if (archivo.size > MAX_BYTES) throw new Error('El archivo pesa más de 15 MB.');
  if (archivo.size === 0) throw new Error('El archivo está vacío.');
  const datos = await archivo.arrayBuffer();
  if (dueno() !== yo) throw new CuentaCambio(); // cambiaron de cuenta mientras se leía el archivo
  if (!(datos.byteLength > 0) || datos.byteLength > MAX_BYTES) throw new Error(datos.byteLength ? 'El archivo pesa más de 15 MB.' : 'El archivo está vacío.');
  const mal = await archivoDanado(datos, t); if (mal) throw new Error(mal);
  if (dueno() !== yo) throw new CuentaCambio();
  const fila = { usuario_id: yo, reserva_id: String(reserva_id), d: d == null ? null : Number(d), titulo: String(titulo ?? ''), tipo: t, bytes: datos.byteLength, guardado: Date.now(), datos, ...(codigo === undefined ? {} : { codigo: String(codigo ?? '').trim() }) };
  try { await tx('readwrite', s => s.put(fila), yo); }
  catch (e) { if (e instanceof CuentaCambio) throw e; throw new Error(e?.name === 'QuotaExceededError' ? 'No hay espacio en el teléfono para guardar el boleto.' : `No se pudo guardar: ${e?.message || e}`); }
  return { reserva_id: fila.reserva_id, bytes: fila.bytes, tipo: t };
}

const resumen = ({ datos, ...r }) => r;
export async function listarBoletos({ d } = {}) {
  const yo = dueno(); if (yo == null) return [];
  let todos; try { todos = await tx('readonly', s => s.index('usuario').getAll(IDBKeyRange.only(yo)), yo); } catch (e) { if (e instanceof CuentaCambio) return []; throw e; }
  if (dueno() !== yo) return [];
  return todos.filter(r => r.usuario_id === yo && (d == null || r.d === Number(d))).sort((a, b) => a.guardado - b.guardado).map(resumen);
}
export async function abrirBoleto(reserva_id) {
  const yo = dueno(); if (yo == null) return null;
  let r; try { r = await tx('readonly', s => s.get([yo, String(reserva_id)]), yo); } catch (e) { if (e instanceof CuentaCambio) return null; throw e; }
  if (!r || r.usuario_id !== yo || dueno() !== yo) return null; // si cambió de cuenta, no se fabrica ninguna URL
  const u = URL.createObjectURL(new Blob([r.datos], { type: r.tipo })); urls.add(u); return u;
}
export async function borrarBoleto(reserva_id) { exige(); const yo = dueno(); await tx('readwrite', s => s.delete([yo, String(reserva_id)]), yo); return true; }
export async function estaGuardado(reserva_id) {
  const yo = dueno(); if (yo == null) return false;
  let r; try { r = await tx('readonly', s => s.getKey([yo, String(reserva_id)]), yo); } catch (e) { if (e instanceof CuentaCambio) return false; throw e; }
  return dueno() === yo && r !== undefined;
}
export async function pedirPersistencia() {
  const o = { persistente: false, usado: 0, cuota: 0 }, a = globalThis.navigator?.storage;
  try { if (a?.persisted && await a.persisted()) o.persistente = true; else if (a?.persist) o.persistente = !!(await a.persist()); } catch { }
  try { if (a?.estimate) { const e = await a.estimate(); o.usado = e.usage || 0; o.cuota = e.quota || 0; } } catch { }
  return o;
}
