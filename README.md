# germanchocero

La web de German Chocero y de **barrio**, el proyecto de poesía con tercero de ESO del
Institut Escola Trinitat Nova (La Capella). Cada página es una hoja rayada, como en su Figma; `alguns adults` es un
fichero: los nombres en escalera y cada texto se abre en su sitio.

- Los textos, en `data/`: `about.json` (es y ca), `students.json` (los poemas),
  `adults.json`, `exercises.json`, `conclusions.json`.
- Las fotos, en `assets/img/<sección>/1.webp, 2.webp…`.
- `npm run dev` → http://localhost:8000. El build escribe `dist/` y la Action lo publica.
