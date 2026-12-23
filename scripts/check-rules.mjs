// Rulings are written by hand in data/rulings.json. This fails when the "Approved Content" part of the
// server rules no longer matches the text those rulings were based on, so someone knows to review them.
// After updating rulings.json, run: npm run check-rules -- --accept
import fs from 'node:fs';
const { rulesDoc } = JSON.parse(fs.readFileSync('data/sources.json', 'utf8'));
const file = 'data/approved-content.txt';
const r = await fetch(`https://docs.google.com/document/d/${rulesDoc}/export?format=txt`, { signal: AbortSignal.timeout(40000) });
if (!r.ok) { console.log(`::warning::Couldn't read the server rules (HTTP ${r.status}).`); process.exit(0); }
const all = (await r.text()).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
const from = all.indexOf('Approved Content'), to = all.findIndex((l, i) => i > from && l.startsWith('Buying, Selling'));
if (from < 0 || to < 0) { console.error('::error::The "Approved Content" section of the server rules has moved or been renamed. Check data/rulings.json against it.'); process.exit(1); }
const now = all.slice(from, to), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n') : [];
if (process.argv.includes('--accept')) { fs.writeFileSync(file, now.join('\n') + '\n'); console.log('Saved the current rules as reviewed.'); process.exit(0); }
const added = now.filter((l) => !old.includes(l)), gone = old.filter((l) => !now.includes(l));
if (added.length || gone.length) {
  console.error(`::error::The approved content rules changed. Update data/rulings.json, then run: npm run check-rules -- --accept\n${gone.map((l) => `- ${l}`).join('\n')}\n${added.map((l) => `+ ${l}`).join('\n')}`);
  process.exit(1);
}
console.log('Rulings match the current server rules.');
