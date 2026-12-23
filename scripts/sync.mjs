// Copies the current index, server rules and homebrew docs from Google Docs into data/.
// Anything that can't be read, or looks broken, keeps its last good copy.
import fs from 'node:fs';
import { parseIndex } from './parse-index.mjs';
import { parseDoc } from './doc-html.mjs';

const { indexDoc, rulesDoc } = JSON.parse(fs.readFileSync('data/sources.json', 'utf8'));
const get = async (id, format) => {
  const r = await fetch(`https://docs.google.com/document/d/${id}/export?format=${format}`, { signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
};
let kept = 0;
const keep = (what, e) => { kept++; console.warn(`::warning::${what}: ${e.message}. Kept the last good copy.`); };

let md = fs.readFileSync('data/INDEX.md', 'utf8');
try {
  const next = (await get(indexDoc, 'md')).replace(/\r\n/g, '\n');
  const before = parseIndex(md).rows.length, after = parseIndex(next).rows.length;
  if (after < before * 0.8) throw new Error(`it dropped from ${before} rows to ${after}`);
  fs.writeFileSync('data/INDEX.md', md = next);
} catch (e) { keep('Index', e); }

const { books } = parseIndex(md);
const docs = [['rules', rulesDoc], ...Object.entries(books).flatMap(([code, b]) => { const id = b.url?.match(/docs\.google\.com\/document\/d\/([\w-]+)/)?.[1]; return id ? [[code, id]] : []; })];
await Promise.all(docs.map(async ([code, id]) => {
  const file = code === 'rules' ? 'data/rules.json' : `data/homebrew/${code.replace('RUSH:', '')}.json`;
  try {
    const sections = parseDoc(await get(id, 'html'));
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).length : 0;
    if (sections.length < 5 || sections.length < old * 0.6) throw new Error(`only ${sections.length} headings, was ${old}`);
    fs.writeFileSync(file, `[\n${sections.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`);
  } catch (e) { keep(books[code]?.title ?? 'Server rules', e); }
}));
console.log(`Read the index, the server rules and ${docs.length - 1} homebrew docs${kept ? `. ${kept} kept their last good copy` : ''}.`);
