# ali-ioi.github.io

Portfolio of Mohammad Ali Gazi (Rihito, ALI-IOI), served by GitHub Pages: https://ali-ioi.github.io/

![The portfolio's social card: the name beside a coverless grimoire, its leaves fanned into a full ring](assets/og-image.png)

| Project | Live | Source |
|---|---|---|
| Cafeteria Pre-Order System (C++17 / WebAssembly) | [demo](https://ali-ioi.github.io/CAFETERIA-PRE-ORDER-SYSTEM/) | [repo](https://github.com/ALI-IOI/CAFETERIA-PRE-ORDER-SYSTEM) |
| Infinite Approximation (orthogonal trajectories, C++ / WebAssembly) | [site](https://ali-ioi.github.io/INFINITE-APPROXIMATION/) | [repo](https://github.com/ALI-IOI/INFINITE-APPROXIMATION) |
| Rihito's Journal (robotics tracker, JavaScript) | [site](https://ali-ioi.github.io/RIHITOS-JOURNAL/) | [repo](https://github.com/ALI-IOI/RIHITOS-JOURNAL) |

## What is on it

- `projects/`: a page for each project with its architecture, real excerpts linked to their lines on GitHub, one hard bug and measured results.
- `workshop/`: the structure theatre (`js/theatre.js`), the expression tree (`js/tree.js`) and the benchmarks.
- `notes/`: technical notes with an RSS feed. Also skills by evidence, a printable CV and card, reading paths, search, credits.

## Change a page

1. Edit the page in `pages/` (not the built file). Each starts with a small JSON block: title, description, date.
2. `npm run build` writes the pages, `data/search.json`, `sitemap.xml` and `notes/feed.xml`. No packages are needed. Commit the result.
3. A new page also goes in the list at the top of `tools/build.mjs`, and `node tools/share.mjs` draws its share picture.

Code excerpts are copied from the public project repositories at fixed commits by `tools/excerpts.mjs`.

## Test

- `npm test`: the built pages are up to date, every local link works, and `js/structures.js` and `js/parse.js` give the same results as the
  real C++ (`tests/fixtures/`, recorded with `tests/cpp/`).
- `npm run validate`: HTML validation.
- `npm run test:browser`: every page in Chromium at 390 and 1440 px in both themes, with axe. It needs `@playwright/test` and
  `@axe-core/playwright`; `PLAYWRIGHT_FROM` can name a `package.json` elsewhere that has them.
- `node bench/run.mjs <cafeteria repo>` repeats the benchmarks (g++ needed) and rewrites `bench/results.json`.

## How it is built

- Every page is complete on its own without JavaScript, apart from the workshop tools and search. The look is a time-magic grimoire: vellum by day, black pages by night. All artwork is original.
- `js/journey.js` adds the drifting slips, the marks beside the page and the fade-ins; "Stop time" holds them too.
- `js/qr-live.js` is the QR code that builds itself out of an open book; the same file in all four sites.
- `js/site.js` runs the theme switch and "Stop time", and loads the 3D book (`js/scene.js`) once the page has finished loading. Browsers without WebGL 2,
  with reduced motion or with Save-Data keep the still pictures `assets/grimoire-day.webp` / `-night.webp`.
- `scene/` is the source of the 3D book. `src/` is three.js code (`book.js` the ring of leaves, its two looks and the glitch; `pages.js` what is printed on them), bundled with
  `cd scene && npm ci && npm run build`. The words printed on the leaves are the page's own text.
- The Content Security Policy allows only this site's own files; there are no inline scripts and no third-party requests.
- `ds/` is the earlier shared "engineering notebook" design system, still served at `/ds/`. This page no longer uses it.
- Checks run on every push: the tests, HTML validation and a link check (`.github/workflows/site-checks.yml`).
- Once a day `.github/workflows/activity.yml` runs `tools/activity.mjs`, which fills `data/activity.json` with the latest public commits. Until it has run, the page says so.

## Licences

- Code and content: MIT (see `LICENSE`).
- Fonts in `fonts/`: Cinzel Decorative, Cormorant Garamond, UnifrakturMaguntia and EB Garamond, SIL Open Font License 1.1 (`fonts/OFL-*.txt`).
- `assets/paper.webp` and `assets/leaf.webp`: ambientCG Paper006, CC0. three.js: MIT, `js/three-LICENSE.txt`.
- Fonts in `ds/fonts/`: Newsreader and JetBrains Mono, SIL Open Font License 1.1 (`ds/fonts/OFL-*.txt`).
