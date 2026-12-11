// vuelta8b: «unexpected_failure» solo no es «tu correo no está en la lista»: un error al mandar el correo del código dice que no se pudo mandar.
// Correr: node scripts/prueba_p9_vuelta8b.mjs
import { mensajeEntrada } from '../web/r9_cuenta.js';
let ok = 0, mal = 0;
const chk = (n, c, extra = '') => { if (c) { ok++; console.log('  ✓', n); } else { mal++; console.log('  ✗', n, '|', JSON.stringify(extra)); } };
const mail = { name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Error sending magic link email' };
const cand = { name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Database error saving new user' };
for (const en of [false, true]) {
  const L = en ? 'en' : 'es';
  chk(`[${L}] V8B-1 fallo al mandar el correo (500 unexpected_failure): mensaje general, no «no está en la lista»`, mensajeEntrada(mail, 'enviar', en, true).clave === 'general', mensajeEntrada(mail, 'enviar', en, true));
  chk(`[${L}] V8B-2 el candado de registro (Database error saving new user) sigue diciendo que no está en la lista`, mensajeEntrada(cand, 'enviar', en, true).clave === 'no_admitida', mensajeEntrada(cand, 'enviar', en, true));
}
console.log(`${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
