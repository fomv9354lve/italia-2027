// Road to 9.0 · n_interfaz (P07.1, T34): pase genérico de accesibilidad sobre lo que app.js ya pinta.
// No cambia textos visibles ni estructura: pone nombres, regiones y estados cuando se derivan sin ambigüedad del propio control.
import { PAQUETE } from './paquete.js';
(() => {
  const idioma = () => (document.documentElement.lang || localStorage.getItem('it27-idioma') || 'es').slice(0, 2);
  const tr = (en, es) => (idioma() === 'en' ? en : es);
  const visible = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!e.checkVisibility || e.checkVisibility()); };
  const limpio = s => (s || '').replace(/\s+/g, ' ').trim();
  const textoVisible = e => limpio([...e.childNodes].map(n => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !n.matches('[aria-hidden=true], .sr') ? n.textContent : '')).join(' '));

  // 1. Regiones con nombre: cada sección de pestaña se llama como su pestaña.
  function regiones() {
    for (const s of document.querySelectorAll('main > section[id^="t-"]')) {
      if (s.getAttribute('aria-label') || s.getAttribute('aria-labelledby')) continue;
      const k = s.id.slice(2), b = document.querySelector(`#tabs [data-t="${k}"]`);
      const nombre = k === 'cuenta' ? tr('Account and settings', 'Cuenta y ajustes') : b ? limpio([...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')) : '';
      if (nombre) { s.setAttribute('role', 'region'); s.setAttribute('aria-label', nombre); }
    }
    const h = document.querySelector('header:not([aria-label])'); if (h && !h.closest('dialog')) h.setAttribute('aria-label', tr(`${PAQUETE.app} header`, `Cabecera de ${PAQUETE.app}`));
  }

  // 2. El diálogo se llama como su primer encabezado (o su primer texto en negrita).
  function dialogos() {
    const d = document.querySelector('dialog#dlg[open]'); if (!d || d.getAttribute('aria-label') || d.getAttribute('aria-labelledby')) return;
    const h = d.querySelector('h1,h2,h3,legend,b,strong');
    if (h) { if (!h.id) h.id = 'r9-dlg-t'; d.setAttribute('aria-labelledby', h.id); } else d.setAttribute('aria-label', tr('Dialog', 'Diálogo'));
  }

  // 3. Botones y enlaces con el mismo texto repetido: se añade el contexto del contenedor MÁS CERCANO que identifica a cada uno
  // (su tarjeta, su fila, su renglón). Se sube desde el control mientras el contenedor siga conteniendo solo uno de los repetidos;
  // dentro de ese tramo se toma el primer encabezado o texto en negrita que no sea el propio control.
  const TITULO = 'h2,h3,h4,b,strong,.x b,.nombre,summary';
  function contexto(e, grupo) {
    let tope = e;
    while (tope.parentElement && tope.parentElement !== document.body && grupo.filter(x => tope.parentElement.contains(x)).length === 1) tope = tope.parentElement;
    for (let a = e.parentElement; a && (a === tope || tope.contains(a)); a = a.parentElement) {
      for (const h of a.querySelectorAll(TITULO)) {
        if (h.contains(e) || e.contains(h) || !visible(h)) continue;
        const c = limpio(h.textContent); if (c) return c.slice(0, 60);
      }
      if (a === tope) break;
    }
    return '';
  }
  function nombres() {
    const m = new Map();
    for (const e of document.querySelectorAll('main button:not([aria-label]):not([aria-labelledby]), main a[href]:not([aria-label]):not([aria-labelledby]), dialog[open] button:not([aria-label]), #hoja button:not([aria-label])')) {
      if (e.closest('#tabs, #dias') || !visible(e)) continue;
      const t = textoVisible(e); if (!t || t.length > 40) continue;
      const k = t.toLowerCase(); m.set(k, (m.get(k) || []).concat(e));
    }
    for (const [, xs] of m) {
      if (xs.length < 2) continue;
      for (const e of xs) { const c = contexto(e, xs); if (c && !c.toLowerCase().includes(textoVisible(e).toLowerCase())) { e.setAttribute('aria-label', `${textoVisible(e)}: ${c}`); e.dataset.r9Nombre = '1'; } }
      // Si aun así dos llevan el mismo nombre (mismo contexto), se numeran: «Fuente: Metro (2 de 3)».
      const por = new Map();
      for (const e of xs) { const n = e.getAttribute('aria-label') || textoVisible(e); por.set(n, (por.get(n) || []).concat(e)); }
      for (const [n, es] of por) if (es.length > 1) es.forEach((e, i) => { e.setAttribute('aria-label', `${n} (${i + 1} ${tr('of', 'de')} ${es.length})`); e.dataset.r9Nombre = '1'; });
    }
    // Los botones de archivo («Guardar boleto en este teléfono») son un <input type=file> dentro de su etiqueta: el nombre sale de la etiqueta y se repite por cada reserva.
    const ar = new Map();
    for (const l of document.querySelectorAll('main label:has(input[type=file])')) {
      const i = l.querySelector('input[type=file]'); if (!i || i.hasAttribute('aria-label') || i.dataset.r9Nombre || !visible(l)) continue;
      const t = textoVisible(l); if (!t) continue; ar.set(t.toLowerCase(), (ar.get(t.toLowerCase()) || []).concat(l));
    }
    for (const [, ls] of ar) {
      if (ls.length < 2) continue;
      ls.forEach((l, i) => { const t = textoVisible(l), c = contexto(l, ls); l.querySelector('input[type=file]').setAttribute('aria-label', `${t}: ${c || `${i + 1} ${tr('of', 'de')} ${ls.length}`}`); l.querySelector('input[type=file]').dataset.r9Nombre = '1'; });
    }
    // Un control con solo un icono o título pero sin texto toma su title.
    for (const e of document.querySelectorAll('button:not([aria-label]):not([aria-labelledby]), a[href]:not([aria-label]):not([aria-labelledby])')) {
      if (!textoVisible(e) && !e.querySelector('img[alt]:not([alt=""])') && e.getAttribute('title')) e.setAttribute('aria-label', e.getAttribute('title'));
    }
  }

  // 4. Estados de interruptores: los botones de grupos de opciones dicen si están elegidos.
  function estados() {
    for (const b of document.querySelectorAll('.opciones button, .seg button, [role=group] > button')) {
      if (b.closest('#tabs, #dias') || b.hasAttribute('aria-current') || b.hasAttribute('aria-selected') || b.hasAttribute('role') && b.getAttribute('role') !== 'button') continue;
      if (b.hasAttribute('aria-pressed') && !b.dataset.r9Pressed) continue;
      b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'); b.dataset.r9Pressed = '1';
    }
  }

  // 5. Avisos: los mensajes de estado y error se anuncian (los de error con prioridad).
  function avisos() {
    for (const e of document.querySelectorAll('.err:not([role]), .error:not([role]), [data-error]:not([role])')) e.setAttribute('role', 'alert');
  }

  // 6. Imágenes sin alt: decorativas (alt vacío) para que el lector no lea el nombre del archivo.
  function imagenes() { for (const i of document.querySelectorAll('img:not([alt])')) i.setAttribute('alt', ''); }

  // 7. Movimiento reducido: el desplazamiento programático deja de ser suave.
  const reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducido) {
    const envolver = (obj, f) => { const o = obj[f]; if (!o) return; obj[f] = function (...a) { if (reducido.matches && a[0] && typeof a[0] === 'object' && a[0].behavior === 'smooth') a[0] = { ...a[0], behavior: 'auto' }; return o.apply(this, a); }; };
    envolver(Element.prototype, 'scrollIntoView'); envolver(window, 'scrollTo'); envolver(Element.prototype, 'scrollTo');
  }

  // 8. Escalas (grupos de radios): flechas, Inicio y Fin mueven y eligen; Tab entra y sale del grupo con una sola parada.
  document.addEventListener('keydown', ev => {
    const r = ev.target?.closest?.('[role=radio]'); if (!r || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const g = r.closest('[role=radiogroup]'); if (!g) return;
    const rs = [...g.querySelectorAll('[role=radio]:not([disabled])')], i = rs.indexOf(r);
    const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: rs.length - 1 }[ev.key];
    if (n === undefined) return;
    ev.preventDefault(); const d = rs[(n + rs.length) % rs.length]; if (d) { d.focus(); d.click(); }
  });

  let t = 0;
  function pase() { t = 0; try { regiones(); dialogos(); nombres(); estados(); avisos(); imagenes(); } catch (e) { /* un fallo del pase nunca rompe la app */ } }
  const cola = () => { if (!t) t = setTimeout(pase, 120); };
  new MutationObserver(cola).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'lang'] });
  cola();
})();
