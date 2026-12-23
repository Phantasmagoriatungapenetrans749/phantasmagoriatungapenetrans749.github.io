// Small in-browser search. Forgiving about accents, punctuation, abbreviations and typos.
export const norm = (s) => s.replace(/[®™©]/g, '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/['’‘`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// The index shortens some names. Let people type either form.
const EXPAND = [[/\bcon arms\b/, 'constitution arms'], [/\b(con|c) brands\b/, 'continental brands'], [/\bl frame\b/, 'linear frame'], [/\bind\b/, 'industries'], [/^hi\b/, 'hammered industries'], [/^centurion essentials\b/, 'ce'], [/^ce\b/, 'centurion essentials']];
// Table slang.
const SLANG = { vhp: 'very heavy pistol', vh: 'very heavy', ar: 'assault rifle', lmg: 'machine gun', hmg: 'machine gun', gl: 'grenade launcher', rl: 'rocket launcher', hsmg: 'heavy smg', fbc: 'fbc', lf: 'linear frame', deck: 'cyberdeck', meds: 'pharmaceuticals', bike: 'bike', car: 'groundcar', laj: 'light armorjack', maj: 'medium armorjack', haj: 'heavy armorjack', heli: 'helicopter', chopper: 'helicopter', av4: 'av 4', av9: 'av 9', sub: 'underwater', gun: 'weapons' };

const dist = (a, b, max) => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp = p;
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) {
      q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1); // swapped letters
    }
    pp = p; p = q;
  }
  return p[b.length];
};

export function makeSearch(d) {
  const label = {}, kinds = {};
  for (const g of d.groups) for (const s of g.subs) { label[`${g.id}/${s.id}`] = `${g.label} ${s.label}`; for (const k of s.kinds ?? []) if (!k.other) kinds[`${g.id}/${s.id}/${k.id}`] = k.label; }
  const docs = d.items.map((it) => {
    const name = norm(it.n), extra = EXPAND.filter(([re]) => re.test(name)).map(([re, to]) => name.replace(re, to));
    return { it, name, names: [name, ...extra], words: [...new Set([name, ...extra].join(' ').split(' '))],
      cat: norm(it.in.map((p) => `${label[p]} ${kinds[`${p}/${it.k?.[p]}`] ?? ''}`).join(' ')).split(' '),
      rest: norm(it.src.map((s) => `${s.c} ${d.books[s.c].t}`).join(' ') + ' ' + (it.fits ?? '')).split(' ') };
  });
  const token = (x, t, fuzzy) => {
    if (x.words.includes(t)) return 10;
    if (x.words.some((w) => w.startsWith(t))) return 7;
    if (t.length > 2 && x.names.some((n) => n.replace(/ /g, '').includes(t))) return 5;
    if (x.cat.includes(t)) return 3;
    if (t.length > 1 && x.cat.some((w) => w.startsWith(t) || (t.length > 3 && w === t.replace(/s$/, '')))) return 3;
    if (t.length > 1 && x.rest.some((w) => w.startsWith(t))) return 1;
    if (fuzzy && t.length > 3) { const max = t.length > 7 ? 2 : 1; if (x.words.some((w) => w.length > 3 && dist(w, t, max) <= max)) return 2; }
    return 0;
  };
  const run = (q, fuzzy) => {
    const ts = q.split(' ');
    return docs.flatMap((x, i) => {
      let score = 0;
      for (const t of ts) { const s = token(x, t, fuzzy); if (!s) return []; score += s; }
      if (x.names.includes(q)) score += 60; else if (x.names.some((n) => n.startsWith(q))) score += 20; else if (x.names.some((n) => ` ${n}`.includes(` ${q}`))) score += 12;
      return [[score - x.name.length / 100, i, x.it]];
    }).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  };
  return (raw) => {
    const q = norm(raw);
    if (!q) return { items: d.items, fuzzy: false };
    const hits = new Map(run(q, false).map((r) => [r[1], r]));
    const slang = q.split(' ').map((t) => SLANG[t] ?? t).join(' ');
    if (slang !== q) for (const r of run(slang, false)) if (!(hits.get(r[1])?.[0] >= r[0])) hits.set(r[1], r);
    if (hits.size) return { items: [...hits.values()].sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((r) => r[2]), fuzzy: false };
    return { items: run(q, true).map((r) => r[2]), fuzzy: true };
  };
}
