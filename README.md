# ali-ioi.github.io

Portfolio of Mohammad Ali Gazi (Rihito, ALI-IOI), served by GitHub Pages: https://ali-ioi.github.io/

![The portfolio's social card: name, a one-line summary and a grimoire seal on graph paper](assets/og-image.png)

| Project | Live | Source |
|---|---|---|
| Cafeteria Pre-Order System (C++17 / WebAssembly) | [demo](https://ali-ioi.github.io/CAFETERIA-PRE-ORDER-SYSTEM/) | [repo](https://github.com/ALI-IOI/CAFETERIA-PRE-ORDER-SYSTEM) |
| Infinite Approximation (orthogonal trajectories, C++ / WebAssembly) | [site](https://ali-ioi.github.io/INFINITE-APPROXIMATION/) | [repo](https://github.com/ALI-IOI/INFINITE-APPROXIMATION) |
| Rihito's Journal (robotics tracker, JavaScript) | [site](https://ali-ioi.github.io/RIHITOS-JOURNAL/) | [repo](https://github.com/ALI-IOI/RIHITOS-JOURNAL) |

## How it is built

- Plain HTML and CSS, no JavaScript and no build step. A strict Content Security Policy (`script-src 'none'`) is set in the page.
- `ds/` is the **Rihito design system** shared by every project site: tokens, light and dark themes, components and self-hosted fonts.
  See [`ds/README.md`](ds/README.md); the style guide is [`ds/index.html`](ds/index.html), served at `/ds/` on the live site.
- `css/site.css` holds the portfolio's own layout. `assets/` holds the icons, the social card and project screenshots (WebP).
- Checks run on every push: HTML validation and a link check (`.github/workflows/site-checks.yml`).

## Licences

- Code and content: MIT (see `LICENSE`).
- Fonts in `ds/fonts/`: Newsreader and JetBrains Mono, SIL Open Font License 1.1 (`ds/fonts/OFL-*.txt`).
