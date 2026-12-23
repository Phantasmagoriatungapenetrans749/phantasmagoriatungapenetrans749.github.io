// The strip under the header. It's a thin window onto ribbon.webp: moving the window through the picture makes the shapes
// morph, and now and then pieces jump, stretch or show another part of the picture. Drawn 12 times a second.
const COLORS = ['#ff2bff', '#2b1dff', '#ffe81a', '#ff4058', '#fff', '#000'], FPS = 12;
const FROM = 40, TO = 110; // The colorful middle of the picture. Above and below it's mostly white.

export function makeRibbon(img, rand = Math.random) {
  const W = img.width, pick = (a) => a[Math.floor(rand() * a.length)], px = (n) => Math.round(n / 4) * 4;
  let bits = [], next = 0.5, burst = 3;
  const row = (n) => { const max = TO - FROM, m = n % (max * 2); return FROM + Math.round(m > max ? max * 2 - m : m); };
  const add = (t, w, big) => {
    const kind = pick(['jump', 'jump', 'swap', 'swap', 'stretch', 'streak']), size = px(12 + rand() * (big ? 180 : 80));
    bits.push({ kind, x: px(rand() * w - size / 2), w: size, born: t, end: t + (kind === 'swap' ? 0.4 + rand() * 1.6 : 0.15 + rand() * 0.45), by: px(8 + rand() * 60) * pick([-1, 1]), sx: rand() * (W - size), sy: rand() * 200, color: pick(COLORS), y: rand(), h: 1 + Math.floor(rand() * 3) });
  };
  return (ctx, w, h, t) => {
    const x0 = Math.round(t * 16) % W, y0 = row(36 + t * 8);
    ctx.imageSmoothingEnabled = false;
    for (let x = -x0; x < w; x += W) ctx.drawImage(img, 0, y0, W, h, x, 0, W, h);
    if (t >= burst) { for (let n = 4 + w / 140; n > 0; n--) add(t, w, true); burst = t + 4 + rand() * 5; }
    if (t >= next) { for (let n = w / 700; n > 0; n--) add(t, w, false); next = t + 0.2 + rand() * 0.6; }
    bits = bits.filter((b) => b.end > t);
    for (const b of bits) {
      if (b.kind === 'streak') { ctx.fillStyle = b.color; ctx.fillRect(b.x, Math.floor(b.y * (h - b.h + 1)), b.w, b.h); continue; }
      const sx = b.kind === 'jump' ? (((b.x + x0 + b.by) % W) + W) % W : b.sx, sy = b.kind === 'swap' ? row(b.sy + (t - b.born) * 45) : y0;
      if (b.kind === 'stretch') ctx.drawImage(img, sx, sy, 2, h, b.x, 0, b.w, h);
      else ctx.drawImage(img, Math.min(sx, W - b.w), sy, b.w, h, b.x, 0, b.w, h);
    }
  };
}

const el = globalThis.document?.querySelector('.ribbon');
if (el) {
  const img = new Image(), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let paint, seen = true, timer = 0, t = 0;
  const size = () => { canvas.width = el.clientWidth; canvas.height = el.clientHeight; };
  const stop = () => { clearTimeout(timer); timer = 0; };
  const tick = () => { t += 1 / FPS; paint(ctx, canvas.width, canvas.height, t); timer = setTimeout(tick, 1000 / FPS); };
  // Nothing runs while the strip is scrolled away, the tab is in the background, or the visitor asked for less motion.
  const sync = () => { const go = paint && seen && !document.hidden && !still.matches; if (go && !timer) tick(); if (!go) stop(); canvas.hidden = still.matches; };
  img.onload = () => { paint = makeRibbon(img); size(); el.append(canvas); sync(); };
  img.src = el.dataset.art;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(el);
  document.addEventListener('visibilitychange', sync); still.addEventListener('change', sync);
  addEventListener('resize', () => { size(); if (timer) paint(ctx, canvas.width, canvas.height, t); });
}
