# Rihito design system

One stylesheet shared by every ALI-IOI project site. Direction: "engineering notebook" (paper, ink, graph grid, serif for reading, mono for labels and code).

- `rihito.css`: tokens, light and dark themes, base styles, shared header and footer, buttons, fields, cards, tags, notes.
- `fonts/`: Newsreader and JetBrains Mono, Latin subsets as WOFF2, SIL Open Font License 1.1 (`OFL-*.txt`).
- `index.html`: style guide; open it to see every token and component.
- `sync.ps1`: copies this folder into the other repos' `ds/` folders.

## Use

```html
<html lang="en" data-accent="teal">  <!-- omit for vermilion; "teal" or "slate" otherwise -->
<link rel="preload" href="ds/fonts/newsreader.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="ds/rihito.css">
<body class="r">
```

Dark mode follows the operating system. Set `data-theme="light"` or `data-theme="dark"` on `<html>` to force one.

## Rules
- Edit only the copy in `ALI-IOI.github.io/ds/`, then run `sync.ps1`.
- Text colours must keep 4.5:1 contrast; borders and focus rings 3:1. The ratios are listed at the top of `rihito.css`.
- Classes are prefixed `r-` so they never clash with a project's own CSS.
