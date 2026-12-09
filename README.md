# italia-2027

App web instalable (PWA) para planear y vivir un viaje de dos: día en dos carriles con mapa, comidas votadas, «¿Qué me falta?», gastos y ubicación.

- `web/`: la app (HTML y JS sin framework, MapLibre + OpenFreeMap, service worker).
- `web/reglas.js`: motor de reglas «¿Qué me falta?» (probar con `node scripts/prueba_reglas.mjs`).
- `supabase/schema.sql`: tablas, RLS, bitácora, candado de reservas.
- `supabase/functions/ingest`: webhook de ubicación (OwnTracks) y pagos (MacroDroid, Atajos, Gmail).
- `scripts/gmail_alertas.gs`: Apps Script que manda las alertas del banco al webhook.

Los datos no viven aquí: solo en Supabase, detrás de RLS para dos correos.

## Puesta en marcha
1. En Supabase, en el SQL editor, corre `supabase/schema.sql`. Luego agrega los dos correos a `miembros`.
2. En Authentication > URL Configuration, pon la URL de GitHub Pages como Site URL.
3. Llena `web/config.js` con la Project URL y la anon key.
4. Publica la función: `supabase functions deploy ingest --no-verify-jwt`.
5. Activa GitHub Pages desde la rama `main`. La app queda en `/web/`.
