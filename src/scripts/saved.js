// My list and Compare. Both live only in this browser.
const KEY = { list: 'rush-list', compare: 'rush-compare', have: 'rush-eb' }, MAX = 4;
const read = (k, or) => { try { return JSON.parse(localStorage.getItem(KEY[k])) ?? or; } catch { return or; } };
const write = (k, v) => { try { localStorage.setItem(KEY[k], JSON.stringify(v)); } catch { /* storage is off: it lasts until the page closes */ } syncSaved(); };
export const getList = () => read('list', []).filter((l) => l?.id && l.q > 0);
export const setList = (v) => write('list', v);
export const getCompare = () => read('compare', []).filter((x) => typeof x === 'string');
export const setCompare = (v) => write('compare', v);
export const getHave = () => read('have', 0);
export const setHave = (v) => write('have', v);

export function syncSaved() {
  const has = { list: new Set(getList().map((l) => l.id)), compare: new Set(getCompare()) };
  for (const a of document.querySelectorAll('[data-count]')) {
    const n = has[a.dataset.count].size, b = a.querySelector('b');
    b.textContent = n; b.hidden = !n; if (a.dataset.count === 'compare') a.hidden = !n;
  }
  for (const b of document.querySelectorAll('[data-save]')) {
    const on = has[b.dataset.save].has(b.dataset.id), full = !on && b.dataset.save === 'compare' && has.compare.size >= MAX;
    b.setAttribute('aria-pressed', on); b.disabled = full;
    b.textContent = b.dataset.save === 'list' ? (on ? 'On your list' : 'Add to list') : on ? 'Comparing' : full ? `Compare is full (${MAX})` : 'Compare';
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-save]'); if (!b) return;
  const id = b.dataset.id;
  if (b.dataset.save === 'list') { const l = getList(); setList(l.some((x) => x.id === id) ? l.filter((x) => x.id !== id) : [...l, { id, q: 1 }]); }
  else { const c = getCompare(); setCompare(c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(0, MAX)); }
});
addEventListener('storage', syncSaved);
addEventListener('pageshow', (e) => { if (e.persisted) syncSaved(); });
