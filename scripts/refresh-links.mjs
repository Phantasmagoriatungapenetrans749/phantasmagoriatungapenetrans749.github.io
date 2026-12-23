// Reads the headings of each public homebrew doc so the site can link straight to an item.
// Run it after items are added or renamed. A doc that can't be read keeps its last known headings.
import fs from 'node:fs';
import { parseIndex } from './parse-index.mjs';

const file = 'data/doc-headings.json';
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const { books } = parseIndex(fs.readFileSync('data/INDEX.md', 'utf8'));
const NAMED = { amp: '&', quot: '"', nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', reg: '®', trade: '™', eacute: 'é', ouml: 'ö', uuml: 'ü', ocirc: 'ô', ndash: '–', mdash: '—', lt: '<', gt: '>' };
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => NAMED[n] ?? m).replace(/\s+/g, ' ').trim();

const out = {}; let failed = 0;
await Promise.all(Object.entries(books).map(async ([code, b]) => {
  const id = b.url?.match(/docs\.google\.com\/document\/d\/([\w-]+)/)?.[1];
  if (!id) return;
  try {
    const r = await fetch(`https://docs.google.com/document/d/${id}/export?format=html`, { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const html = await r.text();
    out[code] = [...html.matchAll(/<h[1-6][^>]*\sid="([^"]+)"[^>]*>(.*?)<\/h[1-6]>/gs)].map((m) => [decode(m[2]), m[1]]).filter(([t]) => t);
    if (!out[code].length) throw new Error('no headings found');
  } catch (e) { failed++; out[code] = old[code] ?? []; console.warn(`${code}: ${e.message}, keeping the last known headings`); }
}));
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(file, '{\n' + Object.entries(sorted).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log(`Saved headings for ${Object.keys(out).length} docs${failed ? `, ${failed} could not be refreshed` : ''}.`);
