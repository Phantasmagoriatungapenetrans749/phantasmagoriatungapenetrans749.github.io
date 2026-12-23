// The sums behind My list. A line is { id, q: how many, p: price each }. p is only stored when someone changes it.
export const each = (l, item) => l.p ?? item?.eb ?? null;
export function totals(lines, byId, have) {
  let total = 0, unpriced = 0;
  for (const l of lines) { const p = each(l, byId.get(l.id)); if (p === null) unpriced++; else total += p * l.q; }
  return { total, unpriced, left: have ? have - total : null };
}
export const num = (s) => { const t = String(s).replace(/\D/g, ''); return t === '' ? null : Math.min(+t, 99999999); };
