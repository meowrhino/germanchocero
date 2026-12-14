/* data/ -> dist/   (npm run build)

     dist/index.html                    portada: german chocero, con los montones barrio y about
     dist/about/index.html              el about en castellano
     dist/about/ca/index.html           el about en catalán
     dist/barrio/index.html             barrio: un montón por sección
     dist/barrio/<sección>/index.html   cada sección: sus fichas

   Todo es una ficha rayada (css/style.css): título, dos líneas rojas y
   las rayas negras; cada línea de texto cae sobre una raya. Se lee sin
   JavaScript; js/fichas.js solo da las flechas ◀ ▶ de los poemas.

   Lo que se edita: data/site.json, data/about.json y un JSON por sección
   (students, adults, exercises, conclusions); las fotos, en
   assets/img/<sección>/1.webp, 2.webp… */

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const OUT = join(ROOT, 'dist');

const errors = [];
const fail = () => {
  console.error(`\n${errors.map((l) => `✗ ${l}`).join('\n')}\n\nNo se escribe nada hasta que se arregle. Casi siempre es una coma: mira GUIA.md.\n`);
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
// la URL de cada sección (ojo: cambiarla rompe los enlaces que ya haya fuera)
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

/** Una ficha: título, las dos rojas, el cuerpo. `back` es el enlace de vuelta, arriba a la derecha. */
const card = ({ title, body, back = '', cls = '', tag = 'section' }) =>
  `<${tag} class="card ${cls}"><header>${title}${back}</header><div class="body">${body}</div></${tag}>`;
/** Un montón de fichas que lleva a una página. */
const stack = (href, title) => `<a class="stack" href="${href}">${card({ title: esc(title), body: '', tag: 'div' })}</a>`;

function page({ path, title, body, lang = 'es', alt = '', script = false }) {
  const up = '../'.repeat(path.split('/').filter(Boolean).length);
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<meta name="description" content="${esc(site.description)}">
${alt}<link rel="stylesheet" href="${up}css/style.css">
</head>
<body>
<main>
${body.replaceAll('{up}', up)}
</main>
${script ? `<script src="${up}js/fichas.js" defer></script>` : ''}
</body>
</html>
`;
  const file = join(OUT, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const back = (href, text) => `<a class="back" href="{up}${href}">${text}</a>`;

/* ---- las páginas ---- */
const pages = [];

pages.push({
  path: '', title: site.title,
  body: card({ title: `<h1>${esc(site.title)}</h1>`, cls: 'page',
    body: `<div class="stacks">${stack('{up}barrio/', site.barrio.title)}${stack('{up}about/', 'about')}</div>` }),
});

for (const [lang, other, path] of [['es', 'ca', 'about'], ['ca', 'es', 'about/ca']]) {
  const href = lang === 'es' ? 'about/ca/' : 'about/';
  pages.push({
    path, lang, title: `about · ${site.title}`,
    alt: `<link rel="alternate" hreflang="es" href="${lang === 'es' ? './' : '../'}">\n<link rel="alternate" hreflang="ca" href="${lang === 'es' ? 'ca/' : './'}">\n`,
    body: card({ title: `<h1>about</h1>`, cls: 'page long',
      back: `<nav class="back"><a href="{up}${href}" hreflang="${other}" lang="${other}">${other}</a> <a href="{up}">${esc(site.title)}</a></nav>`,
      body: prose(about[lang]) }),
  });
}

pages.push({
  path: 'barrio', title: `${site.barrio.title} · ${site.title}`,
  body: card({ title: `<h1>${esc(site.barrio.title)}</h1>`, cls: 'page', back: back('', esc(site.title)),
    body: `<div class="stacks">${site.barrio.sections.map((k) => stack(`{up}barrio/${SLUGS[k]}/`, sections[k].title)).join('')}</div>` }),
});

const toBarrio = back('barrio/', 'barrio');
const head = (k) => `<h1>${esc(sections[k].title)}</h1>`;

// textos alumnos: los escaneos arriba, los poemas debajo, cada fila pasa de lado
{
  const { poems } = sections.students;
  const scans = poems.map((p, i) => `<img ${photo('students', p.scan)} alt="poema ${i + 1}, escaneado" loading="lazy">`).join('');
  const cards = poems.map((p, i) => card({ title: `<h2>poema ${i + 1}</h2>`, cls: 'poem', body: verse(p.text) })).join('');
  pages.push({
    path: 'barrio/textos-alumnos', title: `${sections.students.title} · ${site.title}`, script: true,
    body: card({ title: head('students'), cls: 'page', back: toBarrio,
      body: `<div class="row scans">${scans}</div>` })
      + `<div class="file"><nav class="arrows" hidden><button type="button" data-dir="-1" aria-label="anterior">◀</button><button type="button" data-dir="1" aria-label="siguiente">▶</button></nav><div class="row poems">${cards}</div></div>`,
  });
}

// alguns adults: una ficha por texto; la firma al final
pages.push({
  path: 'barrio/alguns-adults', title: `${sections.adults.title} · ${site.title}`,
  body: card({ title: head('adults'), cls: 'page', back: toBarrio, body: '' })
    + sections.adults.texts.map((t) => card({ title: `<h2>${esc(t.author)}</h2>`,
      body: `${verse(t.text)}<p class="sign">${esc(t.author)}, ${esc(t.role)}</p>` })).join(''),
});

// ejercicios: el folleto, una tira larga
pages.push({
  path: 'barrio/ejercicios', title: `${sections.exercises.title} · ${site.title}`,
  body: card({ title: head('exercises'), cls: 'page long', back: toBarrio,
    body: sections.exercises.blocks.map((b) => {
      if (b.photo) return `<img class="photo" ${photo('exercises', b.photo)} alt="" loading="lazy">`;
      if (b.diary) return `<blockquote class="diary">${prose(b.diary)}</blockquote>`;
      return `${b.date ? `<p class="date">${esc(b.date)}</p>` : ''}${prose(b.text)}`;
    }).join('') }),
});

// conclusiones: el texto entero en una ficha
pages.push({
  path: 'barrio/conclusiones', title: `${sections.conclusions.title} · ${site.title}`,
  body: card({ title: head('conclusions'), cls: 'page long', back: toBarrio,
    body: sections.conclusions.texts.map((t) => `<p class="date">${esc(t.title)}</p>${prose(t.text)}`).join('') }),
});

if (errors.length) fail();

/* ---- escribir ---- */
rmSync(OUT, { recursive: true, force: true });
pages.forEach(page);
for (const dir of ['css', 'js', 'assets']) cpSync(join(ROOT, dir), join(OUT, dir), { recursive: true });
page({ path: '404', title: `no está · ${site.title}`,
  body: card({ title: '<h1>no está</h1>', cls: 'page', back: back('', esc(site.title)), body: '<p>esta página no existe.</p>' }) });
cpSync(join(OUT, '404/index.html'), join(OUT, '404.html'));
writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n'); // noindex hasta tener dominio
writeFileSync(join(OUT, '.nojekyll'), '');
console.log(`✓ dist/: ${pages.length} páginas`);
