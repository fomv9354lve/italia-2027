// Vuelta 7b · comprobaciones de código (sin navegador) de los P3 de Eat y Day. La pantalla se prueba en prueba_p9_vuelta7b.py.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const app = readFileSync(raiz + 'web/app.js', 'utf8'), css = readFileSync(raiz + 'web/r9_vuelta4a.css', 'utf8');
let bien = 0, fallas = 0;
const ok = (n, c) => { if (c) bien++; else { fallas++; console.log('FALLA', n); } };
ok('D-S1 el aviso de firmas tiene modo «suelta» sin botón para firmar', /function avisoVolverAVotar\(s, modo = 'callejon'\)/.test(app) && /modo === 'suelta' \? ''/.test(app));
// v51 (V2, decisión de los dueños): en una ronda sin resultado el aviso ya no es «suelta» (sin botón) sino el de «Volver a votar» con botón; la «suelta» queda para el resto.
ok('D-S1 se pinta en slot abierto sin callejón cuando hay firma pendiente (salvo ronda sin resultado, v51 V2)', /hayFirma && abierto && !callejon && !sinResultado \? avisoVolverAVotar\(s, 'suelta'\)/.test(app));
ok('D-S1 el botón «Volver a votar» existe una sola vez (en el callejón); no se añadió en otros casos', (app.match(/tr\('Vote again', 'Volver a votar'\)/g) || []).length === 1);
ok('D-S2 elegido y reservado reutilizan avisoVolverAVotar (modo reabrir) y el pie solo pide reabrir sin firmas', /avisoVolverAVotar\(s, 'reabrir'\)/.test(app) && /!hayFirma \? `<button data-slot="\$\{esc\(s\.id\)\}" data-acc="desbloquear">/.test(app));
// v53 (R5-2): la regla pasó a horarioDeLugar() de comer.js: primero abre() a la hora del slot y, sin horario estructurado, el horario verificado de las evidencias. Se prueba lo que responde.
ok('D-S3 formCandidata usa horarioDeLugar() a la hora del slot y marca «Cerrado ese día» en las opciones', /function formCandidata\(slot\)[\s\S]{0,900}horarioDeLugar\(l, [^\n]*sl\.d, sl\.h \|\| MOMENTO_H\[sl\.momento\][^\n]*\.abre === false[\s\S]{0,900}Closed that day/.test(app));
{ const { horarioDeLugar } = await import('../web/comer.js'); const { configurarFechas, dow, abre } = await import('../web/reglas.js'); configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
  const d = 3, k = dow(d), l = { id: 'x', tipo: 'comida', nombre: 'X' };
  const est = v => ({ ...l, horario: { [k]: v } }), ev = dias => [{ id: 'e', lugar_id: 'x', campo: 'horario', valor: { texto: 't', dias_cerrado: dias }, fragmento: 't', fuente_url: 'https://example.org/h', tipo_fuente: 'web_oficial', verificado: '2026-12-01T00:00:00Z' }];
  ok('R5-2 con horario estructurado manda abre()', horarioDeLugar(est(null), ev([]), d, '20:00', 'cena').abre === abre(est(null), d, '20:00') && horarioDeLugar(est([['12:00', '23:00']]), ev([0, 1, 2, 3, 4, 5, 6]), d, '20:00', 'cena').abre === true);
  ok('R5-2 sin él, cierra lo que el horario verificado dice cerrado', horarioDeLugar(l, ev([0, 1, 2, 3, 4, 5, 6]), d, '20:00', 'cena').abre === false);
  ok('R5-2 sin horario ni evidencia no se sabe', JSON.stringify(horarioDeLugar(l, [], d, '20:00', 'cena')) === JSON.stringify({ abre: null, verificado: false })); }
ok('D-S3 «no se sabe» no es cerrado (solo === false)', !/formCandidata[\s\S]{0,700}abre\([^)]*\) == false/.test(app));
ok('D-S4 el estado del empate con todas cerradas dice lo mismo que el cuerpo', /callejon === 'empatados' \? tr\('The places that tied are closed that day', 'Los lugares empatados están cerrados ese día'\)/.test(app));
// vuelta10a (D-S7): la regla vive ahora en slotReservaCancelada (una sola función para Eat y Día); la expectativa sigue pidiendo estadoReserva y nada más.
ok('D-S5 la reserva cancelada sale de estadoReserva (la regla de Reservaciones), sin otra', /return ligadas\.length > 0 && ligadas\.every\(p => estadoReserva\(p, \{ tieneCancelada: planTiene\('cancelada'\) \}\)\.conf === 'cancelada'\)/.test(app) && /tr\('Booking cancelled', 'Reserva cancelada'\)/.test(app));
ok('D-N2 el clima separa descripción y número; el número no se encoge', /<span class="pt-desc">\$\{nom\}<\/span><span class="pt-gr">, \$\{cl\.t\}°<\/span>/.test(app) && /\.pt-gr \{ white-space: nowrap; \}/.test(css) && /\.pt-desc \{[^}]*text-overflow: ellipsis/.test(css));
ok('D-N2 en la portada corta la fecha sube (ya no cubre el clima)', /\.pt-fecha[^{]*\{[^}]*top: 28%/.test(css));
ok('D-N3 pasos 4 y 5 de encajarCabecera: solo si los anteriores no bastan, sin alturas por día', /if \(!cabe\(\)\) \{ cab\.classList\.add\('apretada'\)/.test(app) && /if \(!cabe\(\)\) cab\.classList\.add\('sin-linea'\)/.test(app) && !/DIA === \d+ \? .*apretada/.test(app));
ok('D-N3 cada llamada parte de la cabecera completa (quita las clases nuevas)', /por\.classList\.remove\('corta', 'apretada'\); cab\.classList\.remove\('apretada', 'sin-linea'\)/.test(app));
ok('D-N3 el CSS nuevo no está bajo una consulta de ancho que toque 360 px o más', !/@media[^{]*min-width[^{]*\{[^}]*apretada/.test(css));
ok('D-N4 la tarjeta del primer momento no se llama «lo primero» si un traslado sale antes', /antesTras = tras\.some\(t => t\.sale && min\(t\.sale\) < min\(sig\.h\)/.test(app) && /tr\('First activity', 'Primera actividad'\)/.test(app));
ok('«N avisos más»: va al primer pendiente de ese día usando los data-d que ya tiene Pendientes (sin filtro nuevo)', /function irAFalta\(d\)/.test(app) && /x\.dataset\.d === String\(d\)/.test(app) && /l\.onclick = \(\) => irAFalta\(DIA\)/.test(app) && /\.resalta-dia \{/.test(css));
ok('«Hoy»: se mide contra todos los controles visibles y se reevalúa al pintar, desplazar y cambiar el tamaño', /function acomodarHoy\(\)/.test(app) && /addEventListener\('scroll', acomodarHoyLuego/.test(app) && /addEventListener\('resize', acomodarHoyLuego\)/.test(app) && /requestAnimationFrame\(acomodarHoy\)/.test(app));
ok('no se tocó el aviso compacto de encime del integrador (D-N1)', /\.avisos\.compacto \.aviso > span:nth-child\(2\)[^}]*-webkit-line-clamp: 3/.test(css) && /const txtAvisoDia = /.test(app));
console.log(`${bien} bien, ${fallas} fallas`); process.exit(fallas ? 1 : 0);
