// Turns a Google Doc's HTML export into headed sections of small, safe HTML.
// Only the tags written below ever come out, so nothing in a doc can add scripts or styling to the site.
const NAMED = { amp: '&', quot: '"', nbsp: ' ', apos: "'", lt: '<', gt: '>', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', reg: '®', trade: '™', copy: '©', ndash: '–', mdash: '—', hellip: '…', bull: '•', times: '×', frac12: '½', frac14: '¼', deg: '°', middot: '·',
  eacute: 'é', egrave: 'è', ecirc: 'ê', aacute: 'á', agrave: 'à', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å', ccedil: 'ç', iacute: 'í', icirc: 'î', iuml: 'ï', ntilde: 'ñ', oacute: 'ó', ocirc: 'ô', otilde: 'õ', ouml: 'ö', oslash: 'ø', uacute: 'ú', ucirc: 'û', uuml: 'ü', Uuml: 'Ü', Ouml: 'Ö', Auml: 'Ä', Eacute: 'É', szlig: 'ß',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', omega: 'ω', Sigma: 'Σ', sigma: 'σ', Omega: 'Ω', ge: '≥', le: '≤', plusmn: '±', rarr: '→', minus: '−', shy: '' };
export const decode = (s) => s.replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => NAMED[n] ?? m);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const text = (h) => decode(h.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

function safeLink(raw) {
  let u = decode(raw);
  const g = u.match(/^https?:\/\/www\.google\.com\/url\?q=([^&]+)/); if (g) u = decodeURIComponent(g[1]);
  return /^https:\/\/[^\s"<>]+$/.test(u) ? u.replace(/&/g, '&amp;') : null;
}

export function parseDoc(html) {
  const css = html.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '';
  const flags = {};
  for (const [, c, body] of css.matchAll(/\.(c\d+)\{([^}]*)\}/g)) flags[c] = { b: /font-weight:700/.test(body), i: /font-style:italic/.test(body), nb: /font-weight:400/.test(body) };
  const body = html.slice(html.indexOf('<body'));
  const sections = [{ level: 0, title: '', id: null, blocks: [] }];
  const cells = []; // open table cells
  let table = null, row = null, list = [], run = null, head = null, spans = [], link = null;

  const put = (h) => { const cell = cells.at(-1); if (cell) cell.html.push(h); else sections.at(-1).blocks.push(h); };
  const closeRun = () => { const out = run; run = null; return out; };
  const inline = (r) => {
    let out = '', open = '';
    for (const { t, b, i, a } of [...r, { t: '', b: false, i: false, a: null }]) {
      const want = (a ? 'a' : '') + (b ? 'b' : '') + (i ? 'i' : '') + (a ?? '');
      if (t.trim() === '' && t !== '\n' && want !== open && t !== '') { out += t; continue; }
      if (want !== open) { if (open) out += closers(open); if (want) out += (a ? `<a href="${a}">` : '') + (b ? '<strong>' : '') + (i ? '<em>' : ''); open = want; }
      out += t === '\n' ? '<br>' : esc(t);
    }
    return out.replace(/<(strong|em)>(\s*)<\/\1>/g, '$2').replace(/ /g, ' ').replace(/(<br>\s*)+$/, '').replace(/ {2,}/g, ' ').trim();
  };
  const closers = (k) => { const f = k.match(/^(a?)(b?)(i?)/); return (f[3] ? '</em>' : '') + (f[2] ? '</strong>' : '') + (f[1] ? '</a>' : ''); };

  for (const [tok, tag, attrs = ''] of body.matchAll(/<(\/?[a-z][a-z0-9]*)([^>]*)>|[^<]+/g)) {
    if (!tag) { if (run) { const s = spans.at(-1) ?? {}; run.push({ t: decode(tok).replace(/\s*\n\s*/g, ' '), b: !!s.b, i: !!s.i, a: link }); } continue; }
    const cls = attrs.match(/class="([^"]*)"/)?.[1].split(' ') ?? [];
    if (/^h[1-6]$/.test(tag) && !cells.length) { run = []; head = { level: +tag[1], id: attrs.match(/id="([^"]+)"/)?.[1] ?? null }; }
    else if (/^\/h[1-6]$/.test(tag) && head) { const t = closeRun().map((x) => (x.t === '\n' ? ' ' : x.t)).join('').replace(/\s+/g, ' ').trim(); if (t) sections.push({ ...head, title: t, blocks: [] }); head = null; }
    else if (tag === 'p' || (/^h[1-6]$/.test(tag) && cells.length)) run = [];
    else if (tag === '/p' || (/^\/h[1-6]$/.test(tag) && cells.length)) { const h = run ? inline(closeRun()) : ''; if (h) put(cells.length ? { p: h } : `<p>${h}</p>`); }
    else if (tag === 'span') { const f = cls.map((c) => flags[c]).filter(Boolean); spans.push({ b: f.some((x) => x.b) && !f.at(-1)?.nb, i: f.some((x) => x.i) }); }
    else if (tag === '/span') spans.pop();
    else if (tag === 'a') link = safeLink(attrs.match(/href="([^"]*)"/)?.[1] ?? '');
    else if (tag === '/a') link = null;
    else if (tag === 'br') run?.push({ t: '\n' });
    else if (tag === 'ul' || tag === 'ol') { list = []; list.tag = tag; list.depth = +(cls.join(' ').match(/lst-kix_\w+-(\d)/)?.[1] ?? 0); }
    else if (tag === 'li') run = [];
    else if (tag === '/li') { const h = run ? inline(closeRun()) : ''; if (h) list.push(`<li>${h}</li>`); }
    else if (tag === '/ul' || tag === '/ol') { const t = tag.slice(1); if (list.length) { const h = `<${t}${list.depth ? ' class="in"' : ''}>${list.join('')}</${t}>`; put(cells.length ? { raw: h } : h); } list = []; }
    else if (tag === 'table') table = [];
    else if (tag === 'tr') row = [];
    else if (tag === 'td' || tag === 'th') cells.push({ html: [], span: +(attrs.match(/colspan="(\d+)"/)?.[1] ?? 1) });
    else if (tag === '/td' || tag === '/th') { const c = cells.pop(); row?.push({ h: c.html.map((x) => x.p ?? x.raw).join('<br>'), span: c.span }); }
    else if (tag === '/tr') { if (row?.some((c) => c.h)) table?.push(row); row = null; }
    else if (tag === '/table') { if (table?.length) sections.at(-1).blocks.push({ table }); table = null; }
  }
  return sections;
}
