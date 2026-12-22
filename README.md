# ali-ioi.github.io

Portfolio of Mohammad Ali Gazi (Rihito, ALI-IOI), served by GitHub Pages: https://ali-ioi.github.io/

![The portfolio's social card: the name beside an open grimoire inside a brass dial](assets/og-image.png)

| Project | Live | Source |
|---|---|---|
| Cafeteria Pre-Order System (C++17 / WebAssembly) | [demo](https://ali-ioi.github.io/CAFETERIA-PRE-ORDER-SYSTEM/) | [repo](https://github.com/ALI-IOI/CAFETERIA-PRE-ORDER-SYSTEM) |
| Infinite Approximation (orthogonal trajectories, C++ / WebAssembly) | [site](https://ali-ioi.github.io/INFINITE-APPROXIMATION/) | [repo](https://github.com/ALI-IOI/INFINITE-APPROXIMATION) |
| Rihito's Journal (robotics tracker, JavaScript) | [site](https://ali-ioi.github.io/RIHITOS-JOURNAL/) | [repo](https://github.com/ALI-IOI/RIHITOS-JOURNAL) |

## How it is built

- One HTML page that is complete on its own. The look is a time-magic grimoire: vellum by day, black pages by night. All artwork is original.
- `js/journey.js` adds the drifting slips, the marks beside the page and the fade-ins; "Stop time" holds them too.
- `js/site.js` runs the theme switch and "Stop time", and loads the 3D book (`js/scene.js`) once the page has finished loading. Browsers without WebGL 2,
  with reduced motion or with Save-Data keep the still pictures `assets/grimoire-day.webp` / `-night.webp`.
- `scene/` is the source of the 3D book. `dial.py` builds the brass dial in Blender (`assets/dial.glb`); `src/` is three.js code, bundled with
  `cd scene && npm ci && npm run build`. The words printed on the leaves are the page's own text.
- The Content Security Policy allows only this site's own files; there are no inline scripts and no third-party requests.
- `ds/` is the earlier shared "engineering notebook" design system, still served at `/ds/`. This page no longer uses it.
- Checks run on every push: HTML validation and a link check (`.github/workflows/site-checks.yml`).

## Licences

- Code and content: MIT (see `LICENSE`).
- Fonts in `fonts/`: Cinzel Decorative, Cormorant Garamond, UnifrakturMaguntia and EB Garamond, SIL Open Font License 1.1 (`fonts/OFL-*.txt`).
- `assets/paper.webp`: ambientCG Paper006, CC0. three.js: MIT, `js/three-LICENSE.txt`.
- Fonts in `ds/fonts/`: Newsreader and JetBrains Mono, SIL Open Font License 1.1 (`ds/fonts/OFL-*.txt`).
