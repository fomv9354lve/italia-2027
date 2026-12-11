// Vuelta 5d · D-R1: comprobaciones de código (sin navegador): la medición es una sola regla compartida y no hay alturas fijas por día.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const app = readFileSync(raiz + 'web/app.js', 'utf8'), css = readFileSync(raiz + 'web/r9_vuelta4a.css', 'utf8');
let bien = 0, fallas = 0;
const ok = (n, c) => { if (c) bien++; else { fallas++; console.log('FALLA', n); } };
ok('D-R1 existe encajarCabecera y se llama al pintar y al cargar las fuentes', /function encajarCabecera\(/.test(app) && /encajarDia\(\); document\.fonts\?\.ready\?\.then\(encajarDia\)/.test(app));
ok('D-R1 una sola regla de «cabe»: encajarAvisos y encajarCabecera usan filaClave', /const filaClave = /.test(app) && (app.match(/filaClave\(paso\)/g) || []).length === 2);
ok('D-R1 se reevalúa al girar o cambiar el tamaño', /addEventListener\('resize', \(\) => \{ clearTimeout\(REENCAJE\)/.test(app));
ok('D-R1 solo con la barra abajo y fuera de «en viaje»', /innerHeight \/ 2 && !cab\.classList\.contains\('en-viaje'\)/.test(app));
ok('D-R1 la cadena corta conserva el texto (recorte visual, no se borra)', /\.cadena-cambio\.corta > ol[^{]*\{[^}]*max-height: 0/.test(css) && !/\.cadena-cambio\.corta[^{]*\{[^}]*display: none/.test(css));
ok('D-R1 sin alturas fijas por día', !/DIA === \d+ \? .*corta/.test(app));
console.log(`${bien} bien, ${fallas} fallas`); process.exit(fallas ? 1 : 0);
