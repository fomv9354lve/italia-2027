# web/vendor

## supabase-js.mjs
- Paquete: @supabase/supabase-js 2.45.4 (la misma versión que importaba app.js desde esm.sh). Licencia MIT (Supabase, 2020).
- Bundle ESM autocontenido y minificado (~100 KB, sin dependencias externas). Exporta `createClient`.
- Cómo se regeneró (esbuild 0.28.2):
  ```
  npm pack @supabase/supabase-js@2.45.4 && tar xzf supabase-supabase-js-2.45.4.tgz
  cd package && npm i --omit=dev
  npx esbuild dist/module/index.js --bundle --format=esm --minify --platform=browser --target=es2020 --outfile=<proyecto>/web/vendor/supabase-js.mjs
  ```
- Verificación: `node -e "import('./web/vendor/supabase-js.mjs').then(m=>console.log(typeof m.createClient))"`.
- Al subir de versión: cambiar el número arriba, regenerar y agregar el archivo nuevo a la lista de precache de sw.js.

## maplibre-gl-4.7.1.js y maplibre-gl-4.7.1.css
- Paquete: maplibre-gl 4.7.1 (la misma versión que cargaba index.html desde unpkg). Licencia BSD-3-Clause (MapLibre contributors).
- Son `dist/maplibre-gl.js` y `dist/maplibre-gl.css` del paquete, sin tocar (`npm pack maplibre-gl@4.7.1`). El número va en el nombre del archivo para que subir de versión sea un cambio visible.
- Los mosaicos del mapa siguen viniendo de tiles.openfreemap.org (se guardan en la caché `it27-mapa` del service worker cuando se ven con señal).
- Al subir de versión: bajar el paquete nuevo, cambiar el número en el nombre, en index.html y en la lista de precache de sw.js.
