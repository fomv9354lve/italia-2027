// Road to 9.0 · paquete m_seguridad_cuenta: lógica pura (sin DOM ni red) de la entrada, la restauración y la sesión.
// Se prueba con Node (scripts/prueba_p9_seguridad_cuenta.mjs).

// ---- B04.1: el proveedor (Google) devuelve el error en la dirección al volver a la app ----
// Supabase pone error, error_code y error_description en la query o en el hash. Devuelve null si no hay error.
export function errorDeRetorno(search = '', hash = '') {
  const lee = s => new URLSearchParams(String(s || '').replace(/^[?#]/, ''));
  const a = lee(search), b = lee(hash), g = k => a.get(k) || b.get(k) || '';
  const error = g('error'), code = g('error_code'), desc = g('error_description');
  if (!error && !code && !desc) return null;
  return { error, code, desc };
}
// El alta rechazada por el candado llega como «Database error saving new user» (a veces con «unexpected_failure»).
const RE_NO_INVITADA = /saving new user|signups? not allowed|not authorized|registro cerrado|unexpected_failure|no est[aá] en la lista/i;
// vuelta8b: al pedir o verificar el código, «unexpected_failure» solo no basta (también es el código de «Error sending magic link email», que no es de la lista); aquí hace falta el texto.
const RE_NO_INVITADA_MSG = /saving new user|signups? not allowed|not authorized|registro cerrado|no est[aá] en la lista/i;
// El texto crudo (en inglés) solo sirve para depurar: va a la consola, nunca a la pantalla.
export const consolaErrorEntrada = er => (er ? `${er.error || ''} ${er.code || ''} ${String(er.desc || '').replace(/\+/g, ' ')}`.trim().slice(0, 300) : '');
export function textoErrorEntrada(er, en = false) {
  if (!er) return '';
  const crudo = `${er.error || ''} ${er.code || ''} ${er.desc || ''}`;
  if (/access_denied/i.test(er.error || '') && !er.desc && !RE_NO_INVITADA.test(crudo)) return en ? 'Google sign-in was cancelled. You can try again.' : 'Se canceló el acceso con Google. Puedes intentarlo otra vez.';
  if (RE_NO_INVITADA.test(crudo)) return en ? 'This account isn\'t invited to this trip. Ask the organizer to add you.' : 'Esta cuenta no está invitada a este viaje. Pide al organizador que te agregue.';
  if (/otp_expired|link is invalid|has expired|expired/i.test(crudo)) return en ? 'That link or code expired. Ask for a new one by email.' : 'Ese enlace o código venció. Pide uno nuevo por correo.';
  // Lo desconocido nunca se pega: mensaje general con acción; el texto crudo lo manda quien llama a la consola (consolaErrorEntrada).
  return en ? 'Couldn\'t sign in. Try again, or ask for the code by email.' : 'No se pudo entrar. Intenta de nuevo o usa el código por correo.';
}

// ---- C1, C2: errores de la entrada en palabras (nunca el texto crudo del servidor) ----
// fase: 'enviar' (pedir el código), 'verificar' (escribir el código) o 'google'. enLinea: navigator.onLine.
// Devuelve { clave, texto }. El texto crudo no se muestra: quien llama lo guarda en la consola.
const RE_RED = /failed to fetch|networkerror|network request failed|load failed|fetch|retryable|timeout|timed out|offline/i;
const RE_LIMITE = /rate limit|too many|over_.*_rate_limit|only request this after|try again later/i;
// «only request this after 52 seconds»: si el servidor dice cuánto hay que esperar, se dice igual (C6).
export function segundosDeEspera(txt) { const m = /(\d{1,5})\s*(?:s\b|sec)/i.exec(String(txt || '')); return m ? +m[1] : 0; }
export function mensajeEntrada(error, fase = 'enviar', en = false, enLinea = true) {
  const crudo = `${error?.name || ''} ${error?.code || ''} ${error?.message || ''}`, st = +error?.status;
  const T = (e, s) => en ? e : s;
  if (!enLinea || RE_RED.test(crudo) || st === 0) return { clave: 'red', texto: T('No signal. Try again when you have a connection.', 'Sin señal. Inténtalo cuando tengas conexión.') };
  if (st === 429 || RE_LIMITE.test(crudo)) {
    const seg = segundosDeEspera(crudo);
    const cuanto = seg ? (seg < 90 ? T(`${seg} seconds`, `${seg} segundos`) : T(`${Math.ceil(seg / 60)} minutes`, `${Math.ceil(seg / 60)} minutos`)) : T('a few minutes', 'unos minutos');
    return { clave: 'limite', texto: T(`You asked for too many codes. Wait ${cuanto} and try again.`, `Pediste muchos códigos. Espera ${cuanto} e inténtalo otra vez.`) };
  }
  if (RE_NO_INVITADA_MSG.test(crudo) || /signup|sign up/i.test(crudo)) return { clave: 'no_admitida', texto: T('This email isn\'t on the trip\'s list. Ask the organizer to add you.', 'Este correo no está en la lista del viaje. Pide al organizador que te agregue.') };
  if (fase === 'verificar') return { clave: 'codigo', texto: T('That code expired or is wrong. Ask for a new one with "Resend code" and use the latest.', 'Ese código venció o no es correcto. Pide uno nuevo con «Reenviar código» y usa el último.') };
  if (fase === 'google') return { clave: 'general', texto: T('Couldn\'t start Google sign-in. Try again in a moment.', 'No se pudo iniciar con Google. Inténtalo de nuevo en un momento.') };
  return { clave: 'general', texto: T('Couldn\'t send the code. Try again in a moment.', 'No se pudo mandar el código. Inténtalo de nuevo en un momento.') };
}
export const avisoSinSenalEntrada = (en = false) => mensajeEntrada(null, 'enviar', en, false).texto;

// ---- C3: con qué cuenta se entró (solo a su dueño, en su propia cuenta) ----
// C5: cuenta que entró pero no está en la lista del viaje: qué hacer y a quién pedir acceso.
export const textoNoAdmitida = (correo, en = false) => en ? `${correo} isn't on this trip's list. Ask the person who organizes the trip to add that email, or sign in with another one.` : `${correo} no está en la lista de este viaje. Pide a quien organiza el viaje que agregue ese correo, o entra con otro.`;
export const textoSesion = (correo, en = false) => correo ? (en ? `Signed in as ${correo}` : `Sesión: ${correo}`) : '';

// ---- S05.4: restaurar ----
// ¿Lo quitado tenía una reserva o un boleto? Entonces restaurarlo en la app no revive la reserva si se canceló fuera.
export function tieneReserva(tabla, f) {
  if (!f) return false;
  const deCorreo = !!(f.ingesta_clave || (f.origen && !/^(manual|app)$/i.test(String(f.origen))));
  if (tabla === 'plan') return !!(f.reservado || f.boleto_obligatorio || deCorreo);
  if (tabla === 'traslados') return !!(f.boleto || deCorreo);
  if (tabla === 'hoteles') return !!(String(f.confirmacion || '').trim() || deCorreo);
  return false;
}
const claveAviso = h => `${h.regla || ''}|${h.d ?? ''}|${h.txt || ''}`;
// Avisos (choques, faltantes) que aparecen después de restaurar y no estaban antes.
export function avisosNuevos(antes = [], despues = []) {
  const a = new Set((antes || []).map(claveAviso));
  return (despues || []).filter(h => !a.has(claveAviso(h)));
}

// ---- B04.6: lo pendiente de enviar al cerrar sesión ----
// Decisión del dueño (16-dic-2026): cerrar sesión NO borra los cambios sin enviar ni los boletos guardados; se quedan en este teléfono, ligados a esta cuenta.
// Lo que sí se va es la copia del viaje (se vuelve a bajar al entrar). Borrar la cuenta sí quita todo del teléfono.
export function textoCierre(n, en = false) {
  const bol = en ? ' Tickets saved on this phone stay here for when you sign in again.' : ' Los boletos guardados en este teléfono se quedan para cuando vuelvas a entrar.';
  if (!n) return (en ? 'Nothing is waiting to be sent.' : 'No hay nada pendiente de enviar.') + bol;
  return (en ? `${n} ${n === 1 ? 'change is' : 'changes are'} not sent yet. ${n === 1 ? 'It stays' : 'They stay'} on this phone and ${n === 1 ? 'goes' : 'go'} out when you sign in again with this same account, never with another one.`
    : `${n} ${n === 1 ? 'cambio sin enviar se queda' : 'cambios sin enviar se quedan'} en este teléfono y ${n === 1 ? 'sale' : 'salen'} cuando vuelvas a entrar con esta misma cuenta, nunca con otra.`) + bol;
}

// ---- B04.8: reenviar el código con espera ----
export const ESPERA_REENVIO_S = 30;
export const segundosParaReenviar = (ultimoEnvioMs, ahoraMs = Date.now()) => Math.max(0, Math.ceil(ESPERA_REENVIO_S - (ahoraMs - ultimoEnvioMs) / 1000));

// ---- B04.10: cuánto guarda el teléfono ----
export function textoBytes(n, en = false) {
  if (n == null || Number.isNaN(+n)) return en ? 'unknown' : 'no se sabe';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
}
