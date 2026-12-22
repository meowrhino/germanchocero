/* Servidor estático para trabajar en local. Sin dependencias.
   `npm run serve` -> http://localhost:8000

   Sirve dist/, que es la web tal cual se publica. */

import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 8000;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

createServer((req, res) => {
  try {
    // normalize + join: nada de salirse de dist/ con ../
    const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let file = join(DIST, path);
    if (statSync(file).isDirectory()) {
      // con la barra final, como en Pages: las rutas de la web son relativas
      if (!path.endsWith('/')) { res.writeHead(301, { location: `${encodeURI(path)}/` }); res.end(); return; }
      file = join(file, 'index.html');
      statSync(file);
    }
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    createReadStream(join(DIST, '404.html')).on('error', () => res.end('404')).pipe(res);
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
