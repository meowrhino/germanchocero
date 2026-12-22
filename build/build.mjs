/* data/ -> dist/   (npm run build)

     dist/index.html                    portada: german chocero, con los montones barrio y about
     dist/about/index.html              el about en castellano
     dist/about/ca/index.html           el about en catalán
     dist/barrio/index.html             barrio: un montón por sección
     dist/barrio/<sección>/index.html   cada sección: sus fichas

   Cada página es una hoja rayada entera (css/style.css): título, dos
   líneas rojas y las rayas negras; cada línea de texto cae sobre una raya.
   Encima van las cartulinas: los montones (tantas como cosas hay dentro),
   los poemas y los textos de alguns adults. No lleva JavaScript.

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
/** Una cartulina: su título, las dos rojas y el texto. `under` son las que asoman por debajo. */
const card = ({ title, content, under = 0, tag = 'section', attrs = '', cls = '' }) =>
  `<${tag} class="card ${cls}" ${attrs}>${Array.from({ length: under }, (_, i) => `<i style="--k:${under - i}"></i>`).join('')}<header>${title}</header>${body(content)}</${tag}>`;
/** Un montón que lleva a una página: arriba, cómo empieza lo de dentro; debajo, una cartulina por cosa. */
const stack = ({ href, title, count, preview }) => card({ title: esc(title), content: preview,
  under: count - 1, tag: 'a', cls: 'stack', attrs: `href="{up}${href}"` });
const stacks = (list, cls = '') => body(list.map(stack).join(''), `table stacks ${cls}`);

/** Escribe una página en dist/. `{up}` en el contenido es el camino hasta la raíz. */
function page({ path, title, content, lang = 'es', alt = '', description = site.description,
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
</body>
</html>
`;
  const out = join(OUT, file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}

const back = (href) => `<a class="back" href="{up}${href}">volver</a>`;

/* ---- las páginas ---- */
const pages = [];

// lo que hay en cada sección (las cartulinas de su montón) y cómo empieza (lo que se lee en la de arriba)
const { students, adults, exercises, conclusions } = sections;
const INSIDE = {
  students: { count: students.poems.length, preview: verse(students.poems[0].text) },
  adults: { count: adults.texts.length, preview: verse(adults.texts.map((t) => t.author)) },
  exercises: { count: exercises.blocks.length, preview: prose(exercises.blocks[0].text) },
  conclusions: { count: conclusions.texts.length, preview: prose([conclusions.texts[0].title, conclusions.texts[0].text[0]]) },
};

pages.push({
  path: '', title: site.title,
  content: sheet(site.title, '', stacks([
    { href: 'barrio/', title: site.barrio.title, count: site.barrio.sections.length, preview: verse(site.barrio.sections.map((k) => sections[k].title)) },
    { href: 'about/', title: 'about', count: 1, preview: prose(about.es.slice(0, 2)) },
  ], 'home')),
});

for (const [lang, other, path] of [['es', 'ca', 'about'], ['ca', 'es', 'about/ca']]) {
  const href = lang === 'es' ? 'about/ca/' : 'about/';
  pages.push({
    path, lang, title: `about · ${site.title}`,
    alt: `<link rel="alternate" hreflang="es" href="${lang === 'es' ? './' : '../'}">\n<link rel="alternate" hreflang="ca" href="${lang === 'es' ? 'ca/' : './'}">\n`,
    content: sheet('about',
      `<nav class="back"><a href="{up}${href}" hreflang="${other}" lang="${other}">${other}</a> <a href="{up}">${lang === 'ca' ? 'tornar' : 'volver'}</a></nav>`,
      body(prose(about[lang]), 'long')),
  });
}

pages.push({
  path: 'barrio', title: `${site.barrio.title} · ${site.title}`, description: site.barrio.description,
  content: sheet(site.barrio.title, back(''),
    stacks(site.barrio.sections.map((k) => ({ href: `barrio/${SLUGS[k]}/`, title: sections[k].title, ...INSIDE[k] })))),
});

/** La página de una sección de barrio. */
const section = (k, content, more = {}) => pages.push({
  path: `barrio/${SLUGS[k]}`, title: `${sections[k].title} · ${site.title}`, description: site.barrio.description,
  content: sheet(sections[k].title, back('barrio/'), content), ...more,
});

// textos alumnos: cada poema en su cartulina, con el escaneo al lado
section('students', body(students.poems.map((p, i) => `<div class="poem">
<img ${photo('students', p.scan)} alt="poema ${i + 1}, escaneado"${i ? ' loading="lazy"' : ''}>
${card({ title: `<h2>poema ${i + 1}</h2>`, content: verse(p.text) })}
</div>`).join(''), 'table'));

// alguns adults: la mesa, con todas las cartulinas abiertas en dos columnas
section('adults', body(adults.texts.map((t) => card({ title: `<h2>${esc(t.author)}</h2>`,
  content: `${verse(t.text)}<p class="sign">${esc(t.role)}</p>` })).join(''), 'table mesa'), { lang: 'ca' });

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
for (const dir of ['css', 'assets']) cpSync(join(ROOT, dir), join(OUT, dir), { recursive: true });
page({ path: '', file: '404.html', up: BASE, title: `no está · ${site.title}`,
  content: sheet('no está', back(''), body('<p>esta página no existe.</p>')) });
writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n'); // noindex hasta tener dominio
writeFileSync(join(OUT, '.nojekyll'), '');
console.log(`✓ dist/: ${pages.length} páginas`);
