// «Próximo compromiso»: lo que más se busca con prisa. Lógica pura, sin DOM ni red: compromiso_ui.js lo pinta.
// Reloj: siempre hora de Roma (diaDelViaje/horaRoma de sigue.js), nunca la del teléfono. Fuera del viaje: null.
// Sin duración conocida no se inventa hora de fin. Un dato que no es válido (coordenadas, hora) se descarta, no se arregla.
import { diaDelViaje, horaRoma, hotelDeLaNoche, esDiaDelViaje, sumarMinutosRoma } from './sigue.js';

const aMin = h => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h ?? '').trim()); return m && +m[1] <= 23 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const hh = min => { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const coordOk = (la, lo) => typeof la === 'number' && typeof lo === 'number' && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
const txt = s => (typeof s === 'string' && s.trim() ? s.trim() : null);
const SOLO = new Set(['osv', 'lau']);

/**
 * Boleto: { codigo, url, tiene, obligatorio, local }. Solo https cuenta como liga; lo demás es código.
 * `local` (se puede abrir sin red desde este teléfono) solo si: el archivo se comprobó (`archivoLocal`, id confirmado por
 * boletos.estaGuardado), o es un código de texto y el llamador afirma datos del dispositivo (`datosLocales === true`).
 * Una liga https nunca es local por un booleano: la liga necesita red.
 */
export function lecturaBoleto(valor, { obligatorio = false, datosLocales = false, archivoLocal = false } = {}) {
  const s = txt(valor);
  let url = null, codigo = null;
  if (s) {
    try { const u = new URL(s); if (u.protocol === 'https:') url = u.href; else codigo = s.slice(0, 200); } catch { codigo = s.slice(0, 200); }
  }
  const tiene = !!(url || codigo);
  if (!tiene && !obligatorio) return null;
  return { codigo, url, tiene, obligatorio: !!obligatorio, local: !!(tiene && (archivoLocal === true || (!url && datosLocales === true))) };
}

function lugarDe(it, lugares) {
  const l = it.lugar_id ? lugares.find(x => x.id === it.lugar_id) : null;
  const nombre = txt(l?.nombre) || txt(it.lugar);
  const c = coordOk(it.lat, it.lng) ? it : l && coordOk(l.lat, l.lng) ? l : null;
  return nombre || c ? { nombre, lat: c ? c.lat : null, lng: c ? c.lng : null } : null;
}

/**
 * Próximo compromiso de `yo` ('osv' | 'lau') a partir de `ahora` (hora de Roma), o null (fuera del viaje o nada más).
 * Devuelve { tipo: 'reencuentro'|'traslado'|'actividad', yo, otro_quien, d, h, fin, texto, texto_en, lugar, boleto,
 *   ruta, mio, otro, hotel }:
 *  - d,h: día (3..18) y «HH:MM» de Roma del compromiso (en 'reencuentro', del encuentro);
 *  - fin / fin_d: «HH:MM» y día del fin (puede ser el siguiente) solo si hay dur_min válida; si no, null;
 *  - encuentro: en una actividad individual, el reencuentro que viene después ({ d, h, texto, texto_en, lugar }) o null;
 *  - `boletosGuardados`: ids de reserva cuyo archivo confirmó boletos.estaGuardado (único modo de marcar local una liga);
 *  - lugar: { nombre|null, lat|null, lng|null } o null; coordenadas siempre validadas (par numérico en rango);
 *  - boleto: { codigo, url, tiene, obligatorio, local } o null; `datosLocales` = true solo si el llamador lee del dispositivo;
 *  - ruta: { de, a, de_en, a_en } solo en traslado;
 *  - mio / otro: [{ h, texto, texto_en }] lo que hace cada quien por separado hasta el encuentro (vacío si van juntos).
 */
export function proximoCompromiso({ plan = [], traslados = [], hoteles = [], lugares = [], yo, ahora = new Date(), datosLocales = false, boletosGuardados = [] } = {}) {
  if (!SOLO.has(yo)) return null;
  const d0 = diaDelViaje(ahora);
  const m0 = aMin(horaRoma(ahora));
  if (!d0 || m0 == null) return null;
  const guardados = new Set([...boletosGuardados].map(String));
  const bol = (r, v, o) => lecturaBoleto(v, { ...o, datosLocales, archivoLocal: r.id != null && guardados.has(String(r.id)) });
  const k0 = d0 * 1440 + (m0 % 1440);
  const vivo = r => r && !r.borrado && esDiaDelViaje(r.d) && aMin(r.h ?? r.sale) != null;
  const kDe = r => r.d * 1440 + aMin(r.h ?? r.sale) % 1440;
  const P = plan.filter(vivo).map((r, i) => ({ r, k: kDe(r), i })).sort((a, b) => a.k - b.k || a.i - b.i);
  const T = traslados.filter(r => vivo(r) && (r.quien === yo || r.quien === 'ambos' || r.quien == null)).map((r, i) => ({ r, k: kDe(r), i }));
  const mios = P.filter(x => x.r.quien === yo || x.r.quien === 'ambos');
  const sig = [...T.map(x => ({ ...x, t: 0 })), ...mios.map(x => ({ ...x, t: 1 }))].filter(x => x.k >= k0).sort((a, b) => a.k - b.k || a.t - b.t || a.i - b.i)[0];
  // En curso (LED-042): una actividad de los dos que ya empezó y no ha terminado (solo con dur_min conocida: sin duración no se
  // inventa el fin) es lo que se está viviendo; la tarjeta la enseña a ella y deja lo siguiente como «después», no al revés.
  const durOk = r => Number.isFinite(r.dur_min) && r.dur_min > 0;
  const curso = P.filter(x => x.r.quien === 'ambos' && durOk(x.r) && x.k < k0 && k0 < x.k + x.r.dur_min).pop();
  if (!sig && !curso) return null;
  const otro_quien = yo === 'osv' ? 'lau' : 'osv';
  const hotel = hotelDeLaNoche(hoteles.filter(h => !h.borrado), (curso || sig).r.d);
  const base = { yo, otro_quien, hotel: hotel ? { nombre: hotel.nombre, lat: coordOk(hotel.lat, hotel.lng) ? hotel.lat : null, lng: coordOk(hotel.lat, hotel.lng) ? hotel.lng : null } : null };

  if (curso) {
    const r = curso.r, f = sumarMinutosRoma({ d: r.d, h: hh(aMin(r.h)) }, r.dur_min);
    const des = sig ? (sig.t === 0 ? { d: sig.r.d, h: hh(aMin(sig.r.sale)), texto: txt(sig.r.medio) || txt(sig.r.nota), texto_en: txt(sig.r.medio_en) } : { d: sig.r.d, h: hh(aMin(sig.r.h)), texto: txt(sig.r.txt), texto_en: txt(sig.r.txt_en) }) : null;
    return { ...base, tipo: 'actividad', en_curso: true, d: r.d, h: hh(aMin(r.h)), fin: f ? f.h : null, fin_d: f ? f.d : null, texto: txt(r.txt), texto_en: txt(r.txt_en), lugar: lugarDe(r, lugares),
      boleto: bol(r, r.cancelada ? null : r.reservado, { obligatorio: r.boleto_obligatorio }), encuentro: null, despues: des, mio: [], otro: [] };
  }
  if (sig.t === 0) {
    const r = sig.r, lg = lugarDe(r, lugares);
    return { ...base, tipo: 'traslado', d: r.d, h: hh(aMin(r.sale)), fin: null, fin_d: null, llega: txt(r.llega) && aMin(r.llega) != null ? hh(aMin(r.llega)) : null,
      texto: txt(r.medio) || txt(r.nota), texto_en: txt(r.medio_en), lugar: lg, boleto: bol(r, r.boleto, { obligatorio: true }),
      ruta: { de: r.de, a: r.a, de_en: txt(r.de_en), a_en: txt(r.a_en) }, mio: [], otro: [] };
  }

  // Plan: ¿van juntos o separados? La cabeza es SIEMPRE lo que sigue en el reloj. Si lo siguiente es la actividad conjunta
  // de después de una o varias individuales, es el reencuentro. Si lo siguiente es una actividad individual (una cita a las
  // 13:00), esa es la cabeza y el reencuentro de después (20:00) va aparte en `encuentro`: nunca la desplaza.
  const idx = P.findIndex(x => x.r === sig.r);
  const solo = SOLO.has(sig.r.quien);
  let meet = null;
  if (solo) meet = P.slice(idx + 1).find(x => x.r.d === sig.r.d && x.r.quien === 'ambos') || null;
  else { const prev = P.slice(0, idx).filter(x => x.r.d === sig.r.d).pop(); if (prev && SOLO.has(prev.r.quien)) meet = P[idx]; }
  const bloque = (fin) => {
    const ini = P.filter(x => x.r.d === sig.r.d && x.r.quien === 'ambos' && x.k < (fin ? fin.k : sig.k)).pop();
    const it = P.filter(x => x.r.d === sig.r.d && SOLO.has(x.r.quien) && (!ini || x.k > ini.k) && (!fin || x.k < fin.k));
    const f = q => it.filter(x => x.r.quien === q && x.r !== sig.r).map(x => ({ h: hh(aMin(x.r.h)), texto: txt(x.r.txt), texto_en: txt(x.r.txt_en) }));
    return { mio: f(yo), otro: f(otro_quien) };
  };
  const fin_de = r => { if (!(Number.isFinite(r.dur_min) && r.dur_min > 0)) return { fin: null, fin_d: null }; const f = sumarMinutosRoma({ d: r.d, h: hh(aMin(r.h)) }, r.dur_min); return f ? { fin: f.h, fin_d: f.d } : { fin: null, fin_d: null }; };
  const infoMeet = m => m ? { d: m.r.d, h: hh(aMin(m.r.h)), texto: txt(m.r.txt), texto_en: txt(m.r.txt_en), lugar: lugarDe(m.r, lugares) } : null;
  if (meet && !solo) {
    const r = meet.r;
    return { ...base, tipo: 'reencuentro', d: r.d, h: hh(aMin(r.h)), fin: null, fin_d: null, texto: txt(r.txt), texto_en: txt(r.txt_en), lugar: lugarDe(r, lugares),
      boleto: bol(r, r.cancelada ? null : r.reservado, { obligatorio: r.boleto_obligatorio }), encuentro: null, ...bloque(meet) };
  }
  const r = sig.r;
  return { ...base, tipo: 'actividad', d: r.d, h: hh(aMin(r.h)), ...fin_de(r), texto: txt(r.txt), texto_en: txt(r.txt_en), lugar: lugarDe(r, lugares),
    boleto: bol(r, r.cancelada ? null : r.reservado, { obligatorio: r.boleto_obligatorio }), encuentro: infoMeet(meet), ...(solo ? bloque(meet) : { mio: [], otro: [] }) };
}
