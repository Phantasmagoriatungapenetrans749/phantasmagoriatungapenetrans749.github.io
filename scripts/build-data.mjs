// data/*  ->  src/data/index.json (what the site ships) + src/data/report.txt (things worth fixing in the doc)
import fs from 'node:fs';
import { parseIndex, norm, slugify, GROUPS } from './parse-index.mjs';

const read = (f) => JSON.parse(fs.readFileSync(`data/${f}.json`, 'utf8'));
const { sourceCodes, headings: headingNames, sections } = read('corrections'), rulings = read('rulings'), headings = read('doc-headings');
const { books, rows, problems } = parseIndex(fs.readFileSync('data/INDEX.md', 'utf8'), sourceCodes);

// 1. The doc repeats some items in several sections. Fold exact repeats into one item that knows every place it belongs.
const merged = new Map();
for (const r of rows) {
  const key = [norm(r.name), r.cost.text, r.sources.map((s) => s.code + s.pages).sort(), r.eligible].join('|');
  const hit = merged.get(key);
  if (!hit) { merged.set(key, { ...r, places: [[r.group, r.sub]], fits: r.fits ? [r.fits] : [] }); continue; }
  if (!hit.places.some(([g, s]) => g === r.group && s === r.sub)) hit.places.push([r.group, r.sub]);
  if (r.fits && !hit.fits.includes(r.fits)) hit.fits.push(r.fits);
  hit.foundational ||= r.foundational;
}
const items = [...merged.values()];

// 2. Is it allowed on RUSH?
const itemRules = new Map(Object.entries(rulings.items).map(([k, v]) => [norm(k), v]));
const ruleOf = (c) => { const r = c.startsWith('RUSH:') ? 'ok' : rulings.sources[c]; return typeof r === 'string' ? { status: r } : r; };
function rule(it) {
  const codes = it.sources.map((s) => s.code);
  const named = itemRules.get(norm(it.name));
  if (named && !(named.status === 'ok' && codes.some((c) => c.startsWith('RUSH:')))) return named;
  if (it.group === 'upgrades' && !codes.some((c) => c.startsWith('RUSH:'))) return rulings.officialUpgrades;
  const all = codes.map((c) => [c, ruleOf(c)]).filter(([, r]) => r);
  // Interface RED reprints DLC. The rules say a reprint follows its DLC's ruling, so Interface RED only decides when nothing else does.
  const own = all.filter(([c]) => !/^IR\d/.test(c)), pool = own.length ? own : all;
  for (const s of ['ok', 'changed', 'banned']) { const h = pool.find(([, r]) => r.status === s); if (h) return h[1]; }
  return { status: 'unlisted', note: rulings.unlisted };
}

// 3. Link homebrew items to their own heading in the Google Doc.
const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };
const heads = Object.fromEntries(Object.entries(headings).map(([c, hs]) => [c, hs.map(([t, id]) => [norm(t), id])]));
function headingFor(code, name) {
  const hs = heads[code] ?? [], n = norm(headingNames[name] ?? name);
  const exact = hs.find(([t]) => t === n); if (exact) return exact[1];
  const near = hs.filter(([t]) => Math.min(t.length, n.length) >= 7 && (` ${t} `.includes(` ${n} `) || ` ${n} `.includes(` ${t} `)));
  if (near.length === 1) return near[0][1];
  const typo = hs.map(([t, id]) => [lev(t, n), id]).sort((a, b) => a[0] - b[0])[0];
  return n.length >= 8 && typo && typo[0] <= 2 ? typo[1] : null;
}

// Some docs list items in a table with no heading each. Open those at the section: "All land vehicles", "Attackers".
const words = (s) => norm(s).split(' ').filter((w) => w !== 'and').map((w) => w.replace(/s$/, '')).sort().join(' ');
function sectionFor(code, it) {
  const hs = headings[code] ?? [];
  for (const f of it.fits) { const h = hs.find(([t]) => words(t) === words(f)); if (h) return h; }
  const s = sections[code]?.[it.sub];
  return s ? hs.find(([t]) => t === s) ?? null : null;
}

// 4. Stable, readable addresses.
const used = new Set();
for (const it of items) {
  const base = slugify(it.name) || `item-${it.line}`;
  const slug = [base, `${base}-${slugify(it.sub)}`, `${base}-${slugify(it.sources[0]?.code ?? '')}`, `${base}-${it.line}`].find((s) => !used.has(s));
  used.add(slug); it.slug = slug;
}

// 5. "What fits this?" Match each upgrade's eligible items back to the items themselves.
const byName = new Map(); items.forEach((it, i) => { const n = norm(it.name); byName.set(n, [...(byName.get(n) ?? []), i]); });
const mods = items.map(() => []), targets = items.map(() => []);
items.forEach((up, u) => {
  if (!up.eligible) return;
  for (const part of up.eligible.split(/,| or | & |;/).map((s) => norm(s)).filter((s) => s && !/^(any|all) /.test(s))) {
    let hit = byName.get(part) ?? byName.get(part.replace(/s$/, '')) ?? [];
    if (!hit.length && part.length >= 7) { const tail = items.flatMap((it, i) => (norm(it.name).endsWith(` ${part}`) ? [i] : [])); if (tail.length <= 2) hit = tail; }
    for (const i of hit) if (i !== u && items[i].group !== 'upgrades') { if (!mods[i].includes(u)) mods[i].push(u); if (!targets[u].includes(i)) targets[u].push(i); }
  }
});

const unusedRules = [...itemRules.keys()].filter((k) => !byName.has(k));
if (unusedRules.length) { console.error(`rulings.json names items that aren't in the index: ${unusedRules.join(', ')}`); process.exit(1); }

// 6. Write it.
const subs = {}; for (const [g] of GROUPS) subs[g] = [];
for (const { group: g, sub: s } of rows) if (!subs[g].some((x) => x.label === s)) subs[g].push({ id: slugify(s), label: s });
const subId = (g, s) => `${g}/${slugify(s)}`;
const count = {}; let homebrew = 0, direct = 0, section_ = 0; const noAnchor = [];
const outItems = items.map((it, i) => {
  const r = rule(it); count[r.status] = (count[r.status] ?? 0) + 1;
  const sources = it.sources.map((s) => {
    const a = s.code.startsWith('RUSH:') ? headingFor(s.code, it.name) : null;
    const sec = !a && s.code.startsWith('RUSH:') ? sectionFor(s.code, it) : null;
    if (s.code.startsWith('RUSH:')) { homebrew++; a ? direct++ : sec ? section_++ : noAnchor.push(`${it.name} (${s.code})`); }
    return { c: s.code, ...(s.pages.length && { p: s.pages }), ...(a && { a }), ...(sec && { a: sec[1], sec: sec[0] }) };
  });
  return { id: it.slug, n: it.name, in: it.places.map(([g, s]) => subId(g, s)), eb: it.cost.min, cost: it.cost.text, ...(it.cost.tier && { tier: it.cost.tier }), ...(it.cost.unit && { per: it.cost.unit }),
    src: sources, st: r.status, ...(r.note && { note: r.note }), ...(it.foundational && { base: 1 }),
    ...((it.eligible || it.fits.length) && { fits: it.eligible ?? it.fits.join('; ') }), ...(targets[i].length && { on: targets[i].map((x) => items[x].slug) }), ...(mods[i].length && { mods: mods[i].map((x) => items[x].slug) }) };
});
const usedBooks = new Set(outItems.flatMap((i) => i.src.map((s) => s.c)));
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/index.json', JSON.stringify({
  asOf: rulings.asOf, groups: GROUPS.map(([id, l]) => ({ id, label: l, subs: subs[id] })),
  books: Object.fromEntries(Object.entries(books).filter(([c]) => usedBooks.has(c)).map(([c, b]) => [c, { t: b.title.replace(/^Cyberpunk: /, ''), ...(b.url && { u: b.url.replace(/\/edit.*$/, '/edit') }) }])),
  items: outItems,
}));

const STANDARD = { 5: 'Dirt Cheap', 10: 'Cheap', 20: 'Everyday', 50: 'Costly', 100: 'Premium', 500: 'Expensive', 1000: 'Very Expensive', 5000: 'Luxury', 10000: 'Super Luxury' };
const tiers = rows.filter((r) => r.cost.tier && STANDARD[r.cost.min] && STANDARD[r.cost.min] !== r.cost.tier).map((r) => `line ${r.line}: ${r.name}: ${r.cost.text} is marked ${r.cost.tier}, usually ${STANDARD[r.cost.min]}`);
const section = (t, l) => `${t} (${l.length})\n${l.map((x) => `  ${x}`).join('\n')}\n`;
const report = [`${rows.length} rows, ${items.length} items after folding repeats`, `Rulings: ${JSON.stringify(count)}`, `Homebrew links that open at the item: ${direct} of ${homebrew}, plus ${section_} at the right section`, '',
  section('Problems in the index', problems), section('Price and price category disagree', tiers), section('Homebrew items with no matching heading in their doc', noAnchor)].join('\n');
fs.writeFileSync('src/data/report.txt', report);
console.log(report.split('\n').slice(0, 3).join('\n') + `\n${problems.length} problems, ${tiers.length} price mismatches (src/data/report.txt)`);
if (problems.length > 25) { console.error('Too many problems to publish safely. See src/data/report.txt'); process.exit(1); }
