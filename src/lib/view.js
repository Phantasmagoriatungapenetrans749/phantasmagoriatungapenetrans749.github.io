// HTML shared by the live app and the static item pages, so both always show the same thing.
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const STATUS = {
  ok: ['Allowed on RUSH', ''], changed: ['Allowed, with house rules', 'House rules'],
  banned: ['Banned on RUSH', 'Banned'], unlisted: ['Not covered by the rules', 'Ask staff'],
};
export const isHomebrew = (c) => c.startsWith('RUSH:');

export function helpers(d, base) {
  const byId = new Map(d.items.map((i) => [i.id, i]));
  const place = new Map(d.groups.flatMap((g) => g.subs.map((s) => [`${g.id}/${s.id}`, { g, s }])));
  const itemUrl = (id) => `${base}item/${id}/`;
  const catUrl = (path) => { const [c, s] = path.split('/'); return `${base}?c=${c}${s ? `&s=${s}` : ''}`; };
  const pages = (p) => (p?.length ? `p. ${p.join(', ')}` : '');
  const sourceUrl = (s, page = s.p?.[0]) => {
    const u = d.books[s.c].u; if (!u) return null;
    return isHomebrew(s.c) ? (s.a ? `${u}#heading=${s.a}` : u) : page ? `${u}#page=${page}` : u;
  };
  const sourceHint = (s) => {
    if (isHomebrew(s.c)) return s.sec ? `RUSH homebrew. Opens at “${esc(s.sec)}”.` : s.a ? 'RUSH homebrew. Opens at this item.' : 'RUSH homebrew. Opens at the top, so search the doc for the name.';
    if (d.books[s.c].u) return s.p ? `Free DLC. Opens at page ${s.p[0]}.` : 'Free DLC.';
    return s.p ? `Look on ${s.p.length > 1 ? 'pages' : 'page'} ${s.p.join(' and ')} of the book.` : 'Look in the book.';
  };
  const price = (i) => (i.cost ? `${esc(i.cost)}${i.per ? ` <small>${esc(i.per)}</small>` : ''}` : '<small>No price listed</small>');
  const links = (ids) => `<ul class="links">${ids.map((id) => { const x = byId.get(id); return `<li><a href="${itemUrl(id)}" data-item="${id}"><span>${esc(x.n)}</span><span class="num">${esc(x.cost ?? '')}</span></a></li>`; }).join('')}</ul>`;

  function detail(i) {
    const upgrade = i.in[0].startsWith('upgrades/');
    const where = i.in.map((p) => { const { g, s } = place.get(p); return `<a href="${catUrl(p)}" data-cat="${p}">${esc(g.label)}: ${esc(s.label)}</a>`; }).join('<br>');
    const src = i.src.map((s) => {
      const u = sourceUrl(s), body = `<strong>${esc(d.books[s.c].t)}</strong><span>${sourceHint(s)}</span>`;
      return `<li class="${isHomebrew(s.c) ? 'hb' : ''}">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${body}<i aria-hidden="true">↗</i></a>` : `<div>${body}</div>`}</li>`;
    }).join('');
    return `<p class="where">${where}</p>
<h1 tabindex="-1">${esc(i.n)}</h1>
<p class="price"><b>${price(i)}</b>${i.tier ? `<span>${esc(i.tier)}</span>` : ''}${upgrade ? '<span>in materials</span>' : ''}</p>
<div class="ruling ${i.st}"><strong>${STATUS[i.st][0]}</strong>${i.note ? `<p>${esc(i.note)}</p>` : ''}</div>
<h2>Read the rules</h2><ul class="sources">${src}</ul>
${i.fits ? `<h2>Fits</h2>${i.on ? `${links(i.on)}` : ''}${i.on && i.on.length >= i.fits.split(',').length ? '' : `<p>${esc(i.fits)}</p>`}` : ''}
${i.mods ? `<h2>Tech upgrades for this</h2>${links(i.mods)}` : ''}
${i.base ? '<p class="aside">Foundational cyberware. Options are installed into it.</p>' : ''}
<p class="actions"><button type="button" data-copy="${itemUrl(i.id)}">Copy link</button></p>`;
  }

  function row(i, showPlace, current) {
    const s = i.src[0], u = sourceUrl(s), more = i.src.length > 1 ? ` <small>+${i.src.length - 1}</small>` : '';
    const label = `<span class="bk">${esc(d.books[s.c].t)}</span>${s.p ? ` <span class="num">p. ${s.p[0]}</span>` : ''}${more}`;
    const flag = STATUS[i.st][1], cat = showPlace ? place.get(i.in[0]).s.label : i.in[0].startsWith('upgrades/') || i.fits ? i.fits ?? '' : '';
    return `<li class="${i.st}"><a class="main" href="${itemUrl(i.id)}" data-item="${i.id}"${current ? ' aria-current="true"' : ''}><span class="name">${esc(i.n)}${flag ? ` <em>${flag}</em>` : ''}</span><span class="cat">${esc(cat)}</span><span class="cost num">${i.cost ? price(i) : '<small>No price</small>'}</span></a>${u
      ? `<a class="src${isHomebrew(s.c) ? ' hb' : ''}" href="${esc(u)}" target="_blank" rel="noopener" title="Open the rules in ${esc(d.books[s.c].t)}">${label}<i aria-hidden="true">↗</i></a>`
      : `<span class="src">${label}</span>`}</li>`;
  }

  const countIn = (path) => d.items.filter((i) => i.in.some((p) => p === path || p.startsWith(`${path}/`))).length;
  const home = () => `<div class="home">${d.groups.map((g) => `<section><h2><a href="${catUrl(g.id)}" data-cat="${g.id}"><span>${esc(g.label)}</span><span class="num">${countIn(g.id)}</span></a></h2><p>${g.subs.map((s) => `<a href="${catUrl(`${g.id}/${s.id}`)}" data-cat="${g.id}/${s.id}">${esc(s.label)}</a>`).join(' ')}</p></section>`).join('')}</div>`;

  const summary = (i) => {
    const { s } = place.get(i.in[0]);
    return [i.cost ? `${i.cost}${i.per ? ` ${i.per}` : ''}${i.tier ? ` (${i.tier})` : ''}` : null, s.label, STATUS[i.st][0], `Rules: ${i.src.map((x) => `${d.books[x.c].t} ${pages(x.p)}`.trim()).join(', ')}`].filter(Boolean).join(' · ');
  };
  return { byId, place, itemUrl, catUrl, detail, row, home, countIn, summary };
}
