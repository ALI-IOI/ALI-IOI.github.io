// Draws the picture that links to each inner page show in chats and feeds: assets/share/<page>.jpg, 1200 by 630.
// Run it after adding or renaming a page. Needs @playwright/test, see tests/browser.mjs. Usage: node tools/share.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)("@playwright/test"), ROOT = path.join(import.meta.dirname, ".."), OUT = path.join(ROOT, "assets/share");
const pages = fs.readdirSync(path.join(ROOT, "pages"), { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.html$/.test(f) && !/^index\./.test(f));
const kind = (f) => (f.startsWith("projects/") ? "Chapter" : f.startsWith("workshop/") ? "The workshop" : f.startsWith("notes/") ? "The margins" : "Rihito");
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true });
await page.goto(pathToFileURL(path.join(ROOT, "404.html")).href);
for (const f of pages) {
  const src = fs.readFileSync(path.join(ROOT, "pages", f), "utf8"), { name } = JSON.parse(src.slice(4, src.indexOf("}-->") + 1));
  await page.setContent(`<style>
    @font-face { font-family: U; src: url(fonts/unifrakturmaguntia-latin-400-normal.woff2); } @font-face { font-family: E; src: url(fonts/eb-garamond-latin-400-normal.woff2); }
    body { margin: 0; width: 1200px; height: 630px; background: #0b0908 url(assets/grimoire-night.webp) 640px 50% / auto 600px no-repeat; color: #ede4d3; display: grid; align-content: center; }
    div { width: 620px; padding-left: 70px; } p { font: 30px/1.3 E; margin: 0; color: #c79a2e; } p + h1 + p { color: #bbae99; }
    h1 { font: 400 86px/1.05 U; margin: 14px 0 26px; text-wrap: balance; } h1 span { white-space: nowrap; }</style><div><p></p><h1></h1><p></p></div>`);
  await page.evaluate(async ([top, title]) => {
    const [a, h, b] = document.querySelector("div").children; a.textContent = top; title.split(" ").forEach((w, i) => { const s = document.createElement("span"); s.textContent = w; h.append(i ? " " : "", s); }); b.textContent = "Mohammad Ali Gazi, ali-ioi.github.io";
    await document.fonts.ready; await new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = "assets/grimoire-night.webp"; });
  }, [kind(f), name]);
  await page.screenshot({ path: path.join(OUT, `${f.replace(/\.html$/, "").replaceAll("/", "-")}.jpg`), type: "jpeg", quality: 82 });
}
await browser.close();
console.log(`${pages.length} pictures drawn`);
