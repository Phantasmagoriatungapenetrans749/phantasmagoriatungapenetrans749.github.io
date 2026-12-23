# RUSH Index

A fast way to look up anything a character can buy, install, drive or drink on the Cyberpunk RUSH living community.

**Site:** https://redstarcollective.github.io/rush-index/

## What it's for

People open the index in the middle of a game, or right after getting paid. They have four questions:

1. **Where are the rules for this?** Homebrew links open the Google Doc at that item. DLC links open the PDF at the right page. Books show the page number.
2. **Can I afford it?** "Spend up to" hides everything over budget.
3. **Is it allowed on RUSH?** Banned items, house rules, and sources the server rules don't mention are marked.
4. **What fits it?** Items list the Tech upgrades made for them, and upgrades list what they fit.

Anything added to the site should make one of those faster. The site is an index: it points to rules and doesn't copy them.

## Updating it

Every change to `main` is tested and published automatically in a few minutes.

| To change | Edit |
| :-- | :-- |
| Items, prices, sources | In the Google Doc, choose File > Download > Markdown. Replace `data/INDEX.md` with that file. |
| What's allowed | `data/rulings.json`. Update `asOf` too. |
| Typos in source codes, or homebrew links that miss their item | `data/corrections.json` |

If the new file has a section the site doesn't know, more than 25 unreadable rows, or a ruling for an item that isn't in the index, publishing stops and the live site stays as it was.

`npm run data` writes `src/data/report.txt`, which lists things worth fixing in the doc: unknown sources, prices that don't match their category, and homebrew items with no heading to link to.

## Running it on your computer

Needs Node 22.12 or later.

```
npm install
npm run dev
npm test
```

## How it fits together

- `scripts/parse-index.mjs` reads the Markdown tables and decides which category each section belongs to.
- `scripts/build-data.mjs` merges repeated items, applies rulings, and works out links and upgrades.
- `scripts/refresh-links.mjs` reads the headings in the public homebrew docs, so links can open at an item.
- `src/lib/view.js` draws an item. The app and the shareable item pages both use it.
- `src/lib/search.js` is the search, including abbreviations such as "vhp".

## Notice

RUSH Index is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
