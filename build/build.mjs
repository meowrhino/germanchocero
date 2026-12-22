/* data/ -> dist/   (npm run build)

     dist/index.html                    portada: german chocero, con los montones barrio y about
     dist/about/index.html              el about en castellano
     dist/about/ca/index.html           el about en catalán
     dist/barrio/index.html             barrio: un montón por sección
     dist/barrio/<sección>/index.html   cada sección: sus fichas

   Cada página es una hoja rayada entera (css/style.css): título, dos
   líneas rojas y las rayas negras; cada línea de texto cae sobre una raya.
   Se lee sin JavaScript; js/fichas.js solo ayuda al cerrar una ficha.

   Lo que se edita: data/site.json, data/about.json y un JSON por sección
   (students, adults, exercises, conclusions); las fotos, en
   assets/img/<sección>/1.webp, 2.webp… */

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const OUT = join(ROOT, 'dist');
// la raíz publicada: solo la usa el 404, que se sirve desde cualquier dirección
const BASE = process.env.GITHUB_ACTIONS ? '/germanchocero/' : '/';

const errors = [];
const fail = () => {
  console.error(`\n${errors.map((l) => `✗ ${l}`).join('\n')}\n\nNo se escribe nada hasta que se arregle. Casi siempre es una coma.\n`);
  process.exit(1);
};
function read(name) {
  const file = `data/${name}.json`;
  try { return JSON.parse(readFileSync(join(ROOT, file), 'utf8')); } catch (e) {
    errors.push(`${file}: ${e.message.replace(/^.*?JSON[^:]*: ?/, '')}`);
    return null;
  }
}

const site = read('site');
const about = read('about');
// la URL de cada sección (cambiarla rompe los enlaces que ya haya fuera)
const SLUGS = { students: 'textos-alumnos', adults: 'alguns-adults', exercises: 'ejercicios', conclusions: 'conclusiones' };
const sections = Object.fromEntries(Object.keys(SLUGS).map((k) => [k, read(k)]));
if (errors.length) fail();

// el ancho y alto se leen del WebP, no van en el JSON (receta)
function webpSize(b) {
  const ascii = (at, n) => String.fromCharCode(...b.subarray(at, at + n));
  if (b.length < 30 || ascii(0, 4) !== 'RIFF' || ascii(8, 4) !== 'WEBP') return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const u24 = (at) => v.getUint16(at, true) | (v.getUint8(at + 2) << 16);
  const chunk = ascii(12, 4);
  if (chunk === 'VP8X') return { w: 1 + u24(24), h: 1 + u24(27) };
  if (chunk === 'VP8L') { const bits = v.getUint32(21, true); return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 }; }
  return { w: v.getUint16(26, true) & 0x3fff, h: v.getUint16(28, true) & 0x3fff };   // VP8
}
/** `src="…" width height` de una foto; si falta o no es un WebP, lo apunta y el build para. */
const photo = (section, n) => {
  const path = `assets/img/${section}/${n}.webp`;
  if (!existsSync(join(ROOT, path))) { errors.push(`data/${section}.json: falta la foto ${path}`); return ''; }
  const size = webpSize(readFileSync(join(ROOT, path)));
  if (!size) { errors.push(`${path} no es un WebP: pásala por imgToWeb`); return ''; }
  return `src="{up}${path}" width="${size.w}" height="${size.h}"`;
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// un verso por línea, con sus sangrados; una línea vacía es una raya en blanco
const verse = (lines) => lines.map((l) => `<span class="l">${esc(l) || ' '}</span>`).join('');
const prose = (ps) => ps.map((p) => `<p>${esc(p)}</p>`).join('');

const body = (html, cls = '') => `<div class="body ${cls}">${html}</div>`;
/** Una hoja: la cabecera (título y enlace de vuelta) con las dos rojas, y debajo el contenido. */
const sheet = (title, back, content) => `<header><h1>${esc(title)}</h1>${back}</header>${content}`;
/** Un montón de fichas que lleva a una página. */
const stack = (href, title) => `<a class="stack" href="{up}${href}"><header>${esc(title)}</header>${body('')}</a>`;
const stacks = (list) => body(list.join(''), 'stacks');

/** Escribe una página en dist/. `{up}` en el contenido es el camino hasta la raíz. */
function page({ path, title, content, lang = 'es', alt = '', script = false, description = site.description,
  up = '../'.repeat(path.split('/').filter(Boolean).length), file = join(path, 'index.html') }) {
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${alt}<link rel="stylesheet" href="${up}css/style.css">
</head>
<body>
<main>
${content.replaceAll('{up}', up)}
</main>
${script ? `<script src="${up}js/fichas.js" defer></script>` : ''}
</body>
</html>
`;
  const out = join(OUT, file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}

const back = (href, text) => `<a class="back" href="{up}${href}">${text}</a>`;

/* ---- las páginas ---- */
const pages = [];

pages.push({
  path: '', title: site.title,
  content: sheet(site.title, '', stacks([stack('barrio/', site.barrio.title), stack('about/', 'about')])),
});

for (const [lang, other, path] of [['es', 'ca', 'about'], ['ca', 'es', 'about/ca']]) {
  const href = lang === 'es' ? 'about/ca/' : 'about/';
  pages.push({
    path, lang, title: `about · ${site.title}`,
    alt: `<link rel="alternate" hreflang="es" href="${lang === 'es' ? './' : '../'}">\n<link rel="alternate" hreflang="ca" href="${lang === 'es' ? 'ca/' : './'}">\n`,
    content: sheet('about',
      `<nav class="back"><a href="{up}${href}" hreflang="${other}" lang="${other}">${other}</a> <a href="{up}">${esc(site.title)}</a></nav>`,
      body(prose(about[lang]), 'long')),
  });
}

pages.push({
  path: 'barrio', title: `${site.barrio.title} · ${site.title}`, description: site.barrio.description,
  content: sheet(site.barrio.title, back('', esc(site.title)),
    stacks(site.barrio.sections.map((k) => stack(`barrio/${SLUGS[k]}/`, sections[k].title)))),
});

/** La página de una sección de barrio. */
const section = (k, content, more = {}) => pages.push({
  path: `barrio/${SLUGS[k]}`, title: `${sections[k].title} · ${site.title}`, description: site.barrio.description,
  content: sheet(sections[k].title, back('barrio/', esc(site.barrio.title)), content), ...more,
});

// textos alumnos: cada poema, su escaneo y al lado el texto
section('students', sections.students.poems.map((p, i) => `<section>
<header><h2>poema ${i + 1}</h2></header>
${body(`<img ${photo('students', p.scan)} alt="poema ${i + 1}, escaneado"${i ? ' loading="lazy"' : ''}><div>${verse(p.text)}</div>`, 'poem')}
</section>`).join(''));

// alguns adults: el fichero. Los nombres en escalera (--i es el escalón) y cada ficha se abre en su sitio
{
  const { texts } = sections.adults;
  section('adults', `<div class="files" style="--n:${Math.max(1, texts.length - 1)}">${texts.map((t, i) => `<details style="--i:${i}">
<summary><h2>${esc(t.author)}</h2></summary>
${body(`${verse(t.text)}<p class="sign">${esc(t.role)}</p>`)}
</details>`).join('')}</div>${body('')}`, { lang: 'ca', script: true });
}

// ejercicios: el folleto, una tira larga; el diario de German va en castellano
section('exercises', body(sections.exercises.blocks.map((b) => {
  if (b.photo) return `<img class="photo" ${photo('exercises', b.photo)} alt="" loading="lazy">`;
  if (b.diary) return `<blockquote class="diary" lang="es">${prose(b.diary)}</blockquote>`;
  return `${b.date ? `<h2>${esc(b.date)}</h2>` : ''}${prose(b.text)}`;
}).join(''), 'long'), { lang: 'ca' });

// conclusiones: el texto entero
section('conclusions', body(sections.conclusions.texts.map((t) => `<h2>${esc(t.title)}</h2>${prose(t.text)}`).join(''), 'long'));

if (errors.length) fail();

/* ---- escribir ---- */
rmSync(OUT, { recursive: true, force: true });
pages.forEach(page);
for (const dir of ['css', 'js', 'assets']) cpSync(join(ROOT, dir), join(OUT, dir), { recursive: true });
page({ path: '', file: '404.html', up: BASE, title: `no está · ${site.title}`,
  content: sheet('no está', back('', esc(site.title)), body('<p>esta página no existe.</p>')) });
writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n'); // noindex hasta tener dominio
writeFileSync(join(OUT, '.nojekyll'), '');
console.log(`✓ dist/: ${pages.length} páginas`);
