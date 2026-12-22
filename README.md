# germanchocero

La web de German Chocero y de **barrio**, el proyecto de poesía con tercero de ESO del
Institut Escola Trinitat Nova (La Capella). Todo son hojas y cartulinas rayadas, como en su Figma; cada montón lleva tantas
cartulinas como cosas hay dentro (las cuenta el build).

- Los textos, en `data/`: `about.json` (es y ca), `students.json` (los poemas),
  `adults.json`, `exercises.json`, `conclusions.json`.
- Las fotos, en `assets/img/<sección>/1.webp, 2.webp…`.
- `npm run dev` → http://localhost:8000. El build escribe `dist/` y la Action lo publica.
