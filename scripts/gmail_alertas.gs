// Apps Script (script.google.com, con la cuenta de Gmail que recibe las alertas del banco).
// Cada 5 minutos busca alertas nuevas y manda al webhook de la app el asunto y el cuerpo ENMASCARADOS: sin números de tarjeta o cuenta completos
// (quedan los 4 últimos), sin IBAN ni CLABE y sin los importes del saldo. [ronda 5] El script ya NO interpreta el aviso: el servidor aplica la gramática
// estricta de cargo (supabase/functions/ingest/logica.js leerAvisoEstricto). Si el aviso no es un cargo cierto, queda en «por confirmar» en la app,
// con un recorte de 280 caracteres, y una persona lo resuelve con un toque. Un correo se da por procesado solo si el servidor contesta guardado:true
// (cargo guardado o «por confirmar») o descartado:true. Cualquier otra respuesta se reintenta.
// Configurar en Propiedades del script:
//   WEBHOOK = https://<proyecto>.supabase.co/functions/v1/ingest/pago        (SIN query: con «?» o «#» el script no envía y lo registra como error de configuración)
//   SECRETO = la credencial con alcance «pagos» (pestaña Más → Credenciales); viaja en la cabecera Authorization
//   CONSULTA = from:(alertas@tubanco.com) subject:(compra OR cargo) newer_than:2d
// Luego: Activadores → agregar → revisar, cada 5 minutos.

// MISMO código que recortarAviso/enmascararAviso del servidor (supabase/functions/ingest/logica.js; scripts/prueba_cierre_codex.mjs compara los dos con variantes generadas).
function enmascararAvisoBanco(t, max) {
  let s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  s = s.replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,8}(?:\s?[A-Z0-9]{1,3})?\b/g, '[cuenta]');
  s = s.replace(/\d(?:[\s-]?\d){8,}/g, function (x) { return '[••••' + x.replace(/\D/g, '').slice(-4) + ']'; });
  s = s.replace(/\b(?:saldo|balance|disponible|available|disponibile)\b[^]*?(?:\.\s|$)/gi, function (x) { return x.replace(/\d(?:[\d.,'’]*\d)?/g, '***'); });
  return s.slice(0, max);
}

// [ronda 5] La URL de destino se RECONSTRUYE desde origen + ruta: https, host y ruta simples. Si la configurada trae query («?t=», «?%74=», repetidos),
// fragmento, usuario o caracteres raros, es un error de configuración: se registra y NO se envía (devuelve null). Sin seguir redirecciones.
function urlDestino(url) {
  const m = String(url == null ? '' : url).trim().match(/^(https:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?)(\/[A-Za-z0-9._~\/-]*)?$/);
  if (!m) { console.error('Configuración: la URL del webhook debe ser https://host/ruta, sin query («?»), fragmento ni usuario. No se envía nada.'); return null; }
  return m[1] + (m[2] || '');
}

function revisar() {
  const p = PropertiesService.getScriptProperties();
  const webhook = p.getProperty('WEBHOOK'), consulta = p.getProperty('CONSULTA'), secreto = p.getProperty('SECRETO');
  if (!webhook || !consulta || !secreto) throw new Error('WEBHOOK, CONSULTA or SECRETO is missing from the script properties');
  const destino = urlDestino(webhook);
  if (!destino) return; // error de configuración ya registrado: nada sale y nada se marca como visto
  const vistos = JSON.parse(p.getProperty('VISTOS') || '[]');
  const hilos = GmailApp.search(consulta, 0, 30);
  for (const h of hilos) for (const m of h.getMessages()) {
    const id = m.getId(); if (vistos.includes(id)) continue;
    const cuerpo = { id: 'gmail-' + id, fuente: 'gmail', fecha: m.getDate().toISOString(), titulo: enmascararAvisoBanco(m.getSubject(), 300), texto: enmascararAvisoBanco(m.getPlainBody(), 1500) };
    const r = UrlFetchApp.fetch(destino, { method: 'post', followRedirects: false, contentType: 'application/json', headers: { Authorization: 'Bearer ' + secreto }, payload: JSON.stringify(cuerpo), muteHttpExceptions: true });
    if (respuestaLista(r)) vistos.push(id);
  }
  p.setProperty('VISTOS', JSON.stringify(vistos.slice(-300)));
}

// true solo si el servidor confirma que lo tomó (guardado:true: cargo o «por confirmar») o que lo descartó de forma definitiva (descartado:true).
function respuestaLista(r) {
  let j = null;
  try { j = JSON.parse(r.getContentText()); } catch (e) { return false; }
  return !!j && (j.guardado === true || j.descartado === true);
}

// [ronda 5] «confirmaciones» se RETIRÓ: duplicaba el ciclo de reservas con reglas distintas (procesaba solo el último mensaje del hilo y lo daba
// por listo entero). Las confirmaciones del viaje las procesa SOLO gmail_reservas.gs (activador reservasNuevas), mensaje por mensaje y lote por lote,
// con la etiqueta «Insieme-revisar» visible para lo que no se pudo confirmar. Si quedó un activador apuntando aquí, falla a la vista y no toca nada.
function confirmaciones() {
  throw new Error('confirmaciones was retired (round 5): install gmail_reservas.gs and its reservasNuevas trigger, then delete this trigger');
}
