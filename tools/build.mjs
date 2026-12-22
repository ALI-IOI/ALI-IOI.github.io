// Builds every page of the site from pages/: one shared head, header and footer, the code excerpts, the drawings, the search
// index, the feed and the site map. Node 20.11 or later, no packages. Usage: node tools/build.mjs [--check]
// The output is committed: GitHub Pages serves the files as they are. --check only reports files that are out of date.
import fs from "node:fs";
import path from "node:path";
import { PATHS } from "../js/paths.js";
import { qrPath } from "./qr.mjs";

const ROOT = path.join(import.meta.dirname, ".."), SITE = "https://ali-ioi.github.io/", CODE = "https://github.com/ALI-IOI/";
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replaceAll("\r\n", "\n");
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const plain = (html) => html.replace(/<(script|style|svg|pre)\b[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const slug = (s) => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---- the pages, in the order of the contents list
const GROUPS = [
  ["Chapters", ["projects/cafeteria.html", "projects/infinite-approximation.html", "projects/journal.html"]],
  ["Workshop", ["workshop/structures.html", "workshop/trees.html", "workshop/benchmarks.html"]],
  ["Notes", ["notes/index.html", "notes/cancelled-orders-stay-in-the-queue.html", "notes/two-stacks-and-a-tree.html", "notes/measuring-a-right-angle.html"]],
  ["About", ["skills.html", "cv.html", "paths.html", "activity.html", "card.html", "credits.html", "search.html"]],
];
const SITES = [["Cafeteria Pre-Order System", `${SITE}CAFETERIA-PRE-ORDER-SYSTEM/`], ["Infinite Approximation", `${SITE}INFINITE-APPROXIMATION/`], ["Rihito’s Journal", `${SITE}RIHITOS-JOURNAL/`]];

// A page file starts with <!--{ json }--> and continues with what goes inside <main>.
function load(file) {
  const src = read(`pages/${file}`), end = src.indexOf("}-->") + 1;
  return { file, ...JSON.parse(src.slice(4, end)), body: src.slice(end + 3).trim() };
}
const pages = Object.fromEntries(["index.html", ...GROUPS.flatMap(([, f]) => f)].map((f) => [f, load(f)]));
const notes = Object.values(pages).filter((p) => p.published).sort((a, b) => b.published.localeCompare(a.published) || a.title.localeCompare(b.title));
const address = (file) => SITE + file.replace(/(^|\/)index\.html$/, "$1");
const link = (file, root) => (file.endsWith("index.html") ? root + file.slice(0, -10) || "./" : root + file);
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// ---- code excerpts
const excerpts = JSON.parse(read("pages/excerpts.json"));
const colour = (code, lang) => code.split("\n").map((line) => {
  const mark = lang === "cmake" ? /("(?:[^"\\]|\\.)*")|(#.*$)/g : /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\/\/.*$)/g;
  let out = "", at = 0;
  for (const m of line.matchAll(mark)) { out += esc(line.slice(at, m.index)) + `<span class="${m[1] ? "st" : "cm"}">${esc(m[0])}</span>`; at = m.index + m[0].length; }
  return out + esc(line.slice(at));
}).join("\n");
function where(id) {
  const x = excerpts[id];
  if (!x) throw new Error(`No excerpt called ${id}`);
  return { x, lines: x.from === x.to ? `line ${x.from}` : `lines ${x.from} to ${x.to}`,
    href: `${CODE}${x.repo}/blob/${x.commit}/${x.file}#L${x.from}${x.from === x.to ? "" : `-L${x.to}`}` };
}
const at = (id) => { const { x, lines, href } = where(id); return `<a href="${href}">${esc(x.file)}, ${lines}</a>`; };
function code(id) {
  const { x, lines, href } = where(id);
  return `<figure class="code"><pre tabindex="0" role="region" aria-label="${esc(`${x.file}, ${lines}`)}"><code>${colour(x.code, x.file.split(".").pop())}</code></pre><figcaption><a href="${href}">${esc(x.file)}, ${lines}</a></figcaption></figure>`;
}

// ---- drawings: boxes one under another, 360 units wide so they stay readable on a phone
// { label, rows: [[box, box?], "words on the arrow", …] } where a box is [name, what it is, "strong"?]
function plan({ label, rows }) {
  let y = 8, out = "";
  rows.forEach((row) => {
    if (typeof row === "string") {
      out += `<path class="dr-line" d="M180 ${y + 4}V${y + 38}m-5-8 5 8 5-8"/><text class="dr-note" x="192" y="${y + 26}">${esc(row)}</text>`; y += 44; return;
    }
    const w = (344 - 12 * (row.length - 1)) / row.length;
    row.forEach(([name, what, kind], i) => {
      const x = 8 + i * (w + 12);
      out += `<rect class="dr-box${kind ? " dr-strong" : ""}" x="${x}" y="${y}" width="${w}" height="56"/><text class="dr-name" x="${x + w / 2}" y="${y + 25}">${esc(name)}</text><text class="dr-what" x="${x + w / 2}" y="${y + 43}">${esc(what)}</text>`;
    });
    y += 56;
  });
  return `<svg class="drawing" viewBox="0 0 360 ${y + 8}" role="img" aria-label="${esc(label)}">${out}</svg>`;
}

// ---- benchmark charts: log against log, the measured points and the growth that theory gives
const bench = JSON.parse(read("bench/results.json"));
const time = (ns) => (ns >= 1e9 ? `${(ns / 1e9).toPrecision(3)} s` : ns >= 1e6 ? `${(ns / 1e6).toPrecision(3)} ms` : ns >= 1e3 ? `${(ns / 1e3).toPrecision(3)} µs` : `${ns.toPrecision(3)} ns`);
const GROWTH = { "O(1)": () => 1, "O(n)": (n) => n, "O(n log n)": (n) => n * Math.log2(n), "O(n²)": (n) => n * n };
function chart({ op, title, growth, per }) {
  const rows = bench.rows.filter((r) => r.op === op), L = 58, R = 344, T = 14, B = 206;
  const first = rows[0], ideal = rows.map((r) => ({ n: r.n, ns: first.ns * GROWTH[growth](r.n) / GROWTH[growth](first.n) }));
  let lo = Math.floor(Math.log10(Math.min(...rows.map((r) => r.ns), ...ideal.map((r) => r.ns)))), hi = Math.ceil(Math.log10(Math.max(...rows.map((r) => r.ns), ...ideal.map((r) => r.ns))));
  if (hi - lo < 2) hi = lo + 2;
  const x = (n) => L + 8 + (R - L - 16) * Math.log(n / first.n) / Math.log(rows.at(-1).n / first.n), y = (ns) => B - (B - T) * (Math.log10(ns) - lo) / (hi - lo);
  const line = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.n).toFixed(1)} ${y(p.ns).toFixed(1)}`).join("");
  let axis = "";
  for (let e = lo; e <= hi; e++) axis += `<path class="dr-grid" d="M${L} ${y(10 ** e).toFixed(1)}H${R}"/><text class="dr-tick dr-end" x="${L - 6}" y="${(y(10 ** e) + 4).toFixed(1)}">${time(10 ** e).replace(/\.?0+ /, (z) => (z[0] === "." || e < 0 ? " " : z))}</text>`;
  rows.forEach((r, i) => { if (rows.length < 5 || i % 2 === rows.length % 2 ^ 1) axis += `<text class="dr-tick dr-mid" x="${x(r.n).toFixed(1)}" y="${B + 18}">${r.n.toLocaleString("en")}</text>`; });
  const last = rows.at(-1);
  return `<figure class="chart"><h3>${title}</h3><svg viewBox="0 0 360 236" role="img" aria-label="${esc(`${plain(title)}: ${time(first.ns)} at n = ${first.n.toLocaleString("en")}, ${time(last.ns)} at n = ${last.n.toLocaleString("en")}. Expected growth ${growth}.`)}">${axis}<path class="dr-ideal" d="${line(ideal)}"/><path class="dr-real" d="${line(rows)}"/>${rows.map((r) => `<circle class="dr-dot" cx="${x(r.n).toFixed(1)}" cy="${y(r.ns).toFixed(1)}" r="4"/>`).join("")}</svg><figcaption>${per}. Dashed: ${growth}, drawn from the first point.<details><summary>The numbers</summary><table><thead><tr><th scope="col">n</th><th scope="col">Time</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.n.toLocaleString("en")}</td><td>${time(r.ns)}</td></tr>`).join("")}</tbody></table></details></figcaption></figure>`;
}
const machine = () => `<p class="measured">Measured on ${day(bench.date)}: ${esc(bench.machine.cpu.replace(/\((R|TM)\)/g, ""))}, ${bench.machine.memoryGB} GB of memory, Windows 11, ${esc(bench.compiler.replace(/ \(.*\)/, ""))}, <code>${esc(bench.flags)}</code>, code at commit <a href="${CODE}CAFETERIA-PRE-ORDER-SYSTEM/tree/${bench.commit}"><code>${bench.commit.slice(0, 7)}</code></a>.</p>`;

// ---- credits: read out of the licence files themselves
function credits() {
  // every name in the copyright line once, without years, addresses and file names
  const first = (f) => [...new Set(read(f).split("\n").find((l) => /^\s*copyright/i.test(l)).split(/copyright/i).slice(1).map((part) => part
    .replace(/^\s*(\(c\)|©)?\s*[\d, -]*/i, "").replace(/\s*\([^)]*[@/][^)]*\)/g, "").replace(/,? with Reserved Font Name.*$/i, "").replace(/ \S+\.ttf:.*$/, "").replace(/\. This Font.*$/i, "").replace(/[\s.]+$/, "")))].join(", ");
  const fonts = [...fs.readdirSync(path.join(ROOT, "fonts")).filter((f) => f.startsWith("OFL-")).map((f) => `fonts/${f}`), ...fs.readdirSync(path.join(ROOT, "ds/fonts")).filter((f) => f.startsWith("OFL-")).map((f) => `ds/fonts/${f}`)];
  const name = (f) => path.basename(f, ".txt").slice(4).replace(/([a-z])([A-Z])/g, "$1 $2").replace("EBG", "EB G").replace("Jet Brains", "JetBrains").replace("Unifraktur M", "UnifrakturM");
  const row = (what, who, licence, href) => `<tr><th scope="row">${esc(what)}</th><td>${esc(who)}</td><td>${href ? `<a href="${href}">${esc(licence)}</a>` : esc(licence)}</td></tr>`;
  return `<div class="wide" tabindex="0" role="region" aria-label="Licences"><table><thead><tr><th scope="col">What</th><th scope="col">Whose</th><th scope="col">Licence</th></tr></thead><tbody>${[
    row("This site: code and text", first("LICENSE"), "MIT", "LICENSE"), row("three.js, in the 3D book", first("js/three-LICENSE.txt"), "MIT", "js/three-LICENSE.txt"),
    row("Paper texture (ambientCG Paper006)", "ambientCG", "CC0 1.0", "https://ambientcg.com/view?id=Paper006"),
    ...fonts.map((f) => row(`${name(f)}, typeface`, first(f), "OFL 1.1", f))].join("")}</tbody></table></div>`;
}

function paths(root) {
  return Object.entries(PATHS).map(([key, p]) => `<section aria-labelledby="path-${key}"><h2 id="path-${key}">${esc(p.name)}</h2><p>${esc(p.who)}</p><ol class="steps">${p.pages.map(([f, why]) => `<li><a href="${link(f, root)}?path=${key}">${esc(pages[f].name)}</a><span>${esc(why)}</span></li>`).join("")}</ol></section>`).join("\n");
}

// ---- directives inside a page: <!--name argument-->
const DIRECTIVES = {
  code, at, machine, credits, paths: (_, root) => paths(root),
  plan: (json) => plan(JSON.parse(json)), chart: (json) => chart(JSON.parse(json)),
  notes: (_, root) => `<ol class="notes">${notes.map((n) => `<li><h2><a href="${link(n.file, root)}">${esc(n.name)}</a></h2><p class="date"><time datetime="${n.published}">${day(n.published)}</time></p><p>${esc(n.description)}</p></li>`).join("")}</ol>`,
  date: (iso) => `<p class="date"><time datetime="${iso}">${day(iso)}</time></p>`,
  qr: (text) => { const q = qrPath(text); return `<svg class="qr" viewBox="0 0 ${q.size} ${q.size}" role="img" aria-label="QR code for ${esc(text)}" shape-rendering="crispEdges"><path d="${q.d}"/></svg>`; },
};
function fill(page, root) {
  let html = page.body.replace(/<!--(\w+)(?: ([\s\S]*?))?-->/g, (all, name, arg) => (DIRECTIVES[name] ? DIRECTIVES[name](arg, root) : all));
  const used = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (all, n, text) => {
    let id = slug(text) || "part"; while (used.has(id)) id += "-2";
    used.add(id); return `<h${n} id="${id}">${text}</h${n}>`;
  });
  return html.replaceAll("{root}", root);
}

// ---- the frame round every page
const csp = (page) => (page.file === "index.html"
  ? "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'"
  : `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src ${page.fetches ? "'self'" : "'none'"}; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'`);

function contents(page, root) {
  const here = (f) => (f === page.file ? ' aria-current="page"' : "");
  return `<details class="contents"><summary>Contents</summary><nav aria-label="All pages">
${GROUPS.map(([name, files]) => `    <div><p>${name}</p><ul>${files.map((f) => `<li><a href="${link(f, root)}"${here(f)}>${esc(pages[f].name)}</a></li>`).join("")}</ul></div>`).join("\n")}
    <div><p>The other sites</p><ul>${SITES.map(([n, u]) => `<li><a href="${u}">${esc(n)}</a></li>`).join("")}</ul></div>
  </nav></details>`;
}

function frame(page) {
  const root = "../".repeat(page.file.split("/").length - 1), home = page.file === "index.html", url = address(page.file);
  const title = page.title, social = page.social ?? title, share = home ? "assets/og-image.png" : `assets/share/${page.file.replace(/\.html$/, "").replaceAll("/", "-")}.jpg`;
  const shareAlt = page.shareAlt ?? `The page title, ${plain(page.name)}, beside a coverless grimoire, its leaves fanned into a full ring.`;
  const body = fill(page, root);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp(page)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="author" content="Mohammad Ali Gazi">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#EFE3C6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0B0908" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="${url}">
<link rel="me" href="https://github.com/ALI-IOI">
<link rel="alternate" type="application/rss+xml" title="Notes by Rihito" href="${root}notes/feed.xml">
<link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml">
<link rel="icon" href="${root}assets/icon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png">
<meta property="og:type" content="${page.published ? "article" : "website"}">
<meta property="og:site_name" content="Rihito (ALI-IOI)">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(social)}">
<meta property="og:description" content="${esc(page.socialDescription ?? page.description)}">
<meta property="og:image" content="${SITE}${share}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(shareAlt)}">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(social)}">
<meta name="twitter:description" content="${esc(page.socialDescription ?? page.description)}">
<meta name="twitter:image" content="${SITE}${share}">
${home ? read("pages/index.jsonld.html").trim() + "\n" : ""}<script src="${root}js/theme.js"></script>
<link rel="stylesheet" href="${root}css/grimoire.css">
${home ? "" : `<link rel="stylesheet" href="${root}css/leaves.css">\n`}<link rel="stylesheet" href="${root}css/journey.css">
<script src="${root}js/journey.js" defer data-drift="pages" data-reveal="${home ? ".chapter &gt; *, .colophon &gt; *" : ".leaf section &gt; h2, .code, .drawing, .chart"}" data-marks="main h1, main h2${home ? ", main h3" : ""}"></script>
<script type="module" src="${root}js/site.js"></script>
${(page.scripts ?? []).map((s) => `<script type="module" src="${root}js/${s}"></script>\n`).join("")}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${home ? '<div class="stage" id="stage" aria-hidden="true"></div>\n' : ""}
<header class="top"><div class="wrap">
  <a class="brand" href="${root || "./"}"${home ? ' aria-current="page"' : ""}>Rihito</a>
  <nav aria-label="Main" class="row">
    <a href="${home ? "" : root || "./"}#chapters">Chapters</a>
    <a href="${home ? "" : root || "./"}#workshop">Workshop</a>
    <a href="${root}notes/">Notes</a>
    <a href="${root}search.html"${page.file === "search.html" ? ' aria-current="page"' : ""}>Search</a>
  </nav>
  ${contents(page, root)}
  <button type="button" id="theme" hidden>Black pages</button>
</div></header>

<main id="main"${home ? "" : ` class="leaf wrap${page.kind ? ` ${page.kind}` : ""}"`}>
${body}
</main>

<footer class="foot"><div class="wrap">
  <p>© 2026 Mohammad Ali Gazi (Rihito)</p>
  <p><a href="${root}credits.html">Credits</a> · <a href="${root}notes/feed.xml">RSS</a> · <a href="https://github.com/ALI-IOI">GitHub</a> · <a href="https://github.com/ALI-IOI/ALI-IOI.github.io">Source of this site</a></p>
</div></footer>
</body>
</html>
`;
  return { html, body };
}

// ---- what gets written
const out = new Map(), index = [];
for (const page of Object.values(pages)) {
  const { html, body } = frame(page);
  out.set(page.file, html);
  if (page.file === "search.html") continue;
  // the search index: one entry per h1/h2 block of a page
  const parts = body.split(/(?=<h[12]\b)/);
  for (const part of parts) {
    const head = part.match(/^<h([12])\b[^>]*?(?: id="([^"]+)")?[^>]*>([\s\S]*?)<\/h\1>/), text = plain(head ? part.slice(head[0].length) : part);
    if (!text && !head) continue;
    index.push({ u: link(page.file, "") + (head?.[1] === "2" && head[2] ? `#${head[2]}` : ""), p: page.name, h: head?.[1] === "2" ? plain(head[3]) : "", x: text });
  }
}
out.set("data/search.json", `[\n${index.map((e) => JSON.stringify(e)).join(",\n")}\n]\n`);
out.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(pages).filter((p) => p.file !== "search.html").map((p) => `  <url>\n    <loc>${address(p.file)}</loc>\n    <lastmod>${p.updated}</lastmod>\n  </url>`).join("\n")}
</urlset>
`);
const rfc = (iso) => new Date(`${iso}T00:00:00Z`).toUTCString();
out.set("notes/feed.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Notes by Rihito</title>
  <link>${SITE}notes/</link>
  <description>Short technical notes on the code behind the projects on ali-ioi.github.io.</description>
  <language>en</language>
  <atom:link href="${SITE}notes/feed.xml" rel="self" type="application/rss+xml"/>
${notes.map((n) => `  <item>\n    <title>${esc(n.name)}</title>\n    <link>${address(n.file)}</link>\n    <guid isPermaLink="true">${address(n.file)}</guid>\n    <pubDate>${rfc(n.published)}</pubDate>\n    <description>${esc(n.description)}</description>\n  </item>`).join("\n")}
</channel>
</rss>
`);

const check = process.argv.includes("--check"), stale = [];
for (const [file, text] of out) {
  const full = path.join(ROOT, file), old = fs.existsSync(full) ? fs.readFileSync(full, "utf8").replaceAll("\r\n", "\n") : null;
  if (old === text) continue;
  stale.push(file);
  if (!check) { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
}
if (check && stale.length) { console.error(`Out of date, run "npm run build": ${stale.join(", ")}`); process.exit(1); }
console.log(check ? `${out.size} files are up to date` : `${stale.length} of ${out.size} files written`);
