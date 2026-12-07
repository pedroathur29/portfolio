// Checks the site's content for the mistakes that are easy to make when editing by hand.
//   node tools/check.mjs
// No dependencies, nothing is changed. Exit code 1 when something needs attention.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(root, 'index.html'), 'utf8');
// project case pages (projetos/<name>/index.html): their text and files are checked too
const caseDirs = existsSync(join(root, 'projetos')) ? readdirSync(join(root, 'projetos')).filter((d) => statSync(join(root, 'projetos', d)).isDirectory()) : [];
const cases = caseDirs.map((d) => ({ dir: join(root, 'projetos', d), name: `projetos/${d}`, text: readFileSync(join(root, 'projetos', d, 'index.html'), 'utf8') }));
const problems = [];
const problem = (kind, text) => problems.push(`${kind.padEnd(14)} ${text}`);

const decode = (s) => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/* ---- English text: every translatable string has an entry, and every entry is used ---- */
const { default: en } = await import(pathToFileURL(join(root, 'assets/js/i18n/en.js')).href);
const used = new Set();

// an element marked data-t holds only text, so its text runs up to the next tag
const allPages = [page, ...cases.map((c) => c.text)].join('\n');
for (const m of allPages.matchAll(/<(\w+)\b([^>]*)>([^<]*)(?=<)/g)) {
  if (!/\sdata-t(?=[\s=]|$)/.test(m[2])) continue;
  const explicit = m[2].match(/\sdata-t="([^"]*)"/);
  used.add(explicit ? decode(explicit[1]) : decode(m[3].trim()));
}
for (const m of allPages.matchAll(/<(\w+)([^>]*?)\sdata-t-attrs="([^"]*)"([^>]*)>/g)) {
  for (const attr of m[3].split(' ')) {
    const value = (m[0].match(new RegExp(`\\s${attr}="([^"]*)"`)) || [])[1];
    if (value == null) problem('attribute', `data-t-attrs lists "${attr}" but ${m[1]} has none`);
    else used.add(decode(value));
  }
}
for (const m of page.matchAll(/data-wa-service="([^"]*)"/g)) used.add(decode(m[1]));
const fill = page.match(/data-fill="([^"]*)"/);
if (fill) used.add(decode(fill[1]));
for (const file of readdirSync(join(root, 'assets/js')).filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(join(root, 'assets/js', file), 'utf8');
  for (const m of src.matchAll(/\btr\('([^']+)'\)/g)) used.add(m[1]);
}
for (const key of used) if (!(key in en)) problem('no English', JSON.stringify(key));
for (const key of Object.keys(en)) if (!used.has(key)) problem('unused English', JSON.stringify(key));
if (/data-(pt|en)\b/.test(page)) problem('old markup', 'data-pt / data-en are still in index.html');

/* ---- ids and links ---- */
const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const seen = new Set();
for (const id of ids) { if (seen.has(id)) problem('duplicate id', id); seen.add(id); }
for (const m of page.matchAll(/\shref="#([^"]+)"/g)) if (!seen.has(m[1])) problem('broken anchor', '#' + m[1]);
for (const m of page.matchAll(/aria-(?:controls|labelledby)="([^"]+)"/g)) if (!seen.has(m[1])) problem('broken aria', m[1]);

/* ---- local files the page points at ---- */
const refs = new Set();
for (const m of page.matchAll(/\s(?:src|href)="(?!https?:|#|mailto:|data:)([^"]+)"/g)) refs.add(m[1]);
for (const m of page.matchAll(/\ssrcset="([^"]+)"/g)) m[1].split(',').forEach((p) => refs.add(p.trim().split(/\s+/)[0]));
// screens the projects table loads from its data attributes
for (const m of page.matchAll(/\sdata-shots="([^"]+)"/g)) m[1].trim().split(/\s+/).forEach((v) => refs.add(v.slice(v.indexOf(':') + 1)));
for (const m of page.matchAll(/\sdata-reel="([^"]+)"/g)) m[1].trim().split(/\s+/).forEach((f) => refs.add(f));
for (const f of refs) if (!existsSync(join(root, f))) problem('missing file', f);
for (const c of cases) {
  const found = new Set();
  for (const m of c.text.matchAll(/\s(?:src|href)="(?!https?:|#|mailto:|data:)([^"#]+)/g)) found.add(m[1]);
  for (const m of c.text.matchAll(/\ssrcset="([^"]+)"/g)) m[1].split(',').forEach((p) => found.add(p.trim().split(/\s+/)[0]));
  for (const f of found) if (!existsSync(join(c.dir, f))) problem('missing file', `${f} (in ${c.name})`);
  const ids2 = [...c.text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const m of c.text.matchAll(/aria-(?:controls|labelledby)="([^"]+)"/g)) if (!ids2.includes(m[1])) problem('broken aria', `${m[1]} (in ${c.name})`);
}
const css = readFileSync(join(root, 'assets/css/main.css'), 'utf8');
for (const m of css.matchAll(/url\(([^)]+)\)/g)) {
  const f = m[1].replace(/['"]/g, '');
  if (!f.startsWith('data:') && !existsSync(join(root, 'assets/css', f))) problem('missing file', f + ' (in main.css)');
}

/* ---- things that were taken out on purpose ---- */
const pageWithoutCleanup = page.replace(/^.*palette2.*$/m, ''); // the one line that removes the old saved setting
for (const word of ['palette', 'cursor-toggle', 'cursor-dot']) {
  for (const [name, text] of [['index.html', pageWithoutCleanup], ['main.css', css]]) {
    if (text.includes(word)) problem('left over', `"${word}" in ${name}`);
  }
}

/* ---- WhatsApp: one number everywhere, and the same one written out in the page ---- */
const waNumbers = new Set([...page.matchAll(/wa\.me\/(\d+)/g)].map((m) => m[1]));
if (waNumbers.size > 1) problem('whatsapp', 'more than one number in wa.me links: ' + [...waNumbers].join(', '));
for (const n of waNumbers) {
  const local = n.slice(2); // without the country code
  const written = `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (!page.includes(written)) problem('whatsapp', `the page does not show ${written}`);
}
if (/"telephone"/.test(page)) problem('privacy', 'telephone is in the structured data');

if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} thing(s) to look at.`);
  process.exit(1);
}
console.log(`All good: ${used.size} texts with English, ${ids.length} ids, ${refs.size} local files.`);
