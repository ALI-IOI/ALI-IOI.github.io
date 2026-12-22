// Opens every page in Chromium at a phone and a desktop size, in both themes: no errors, no refused files, no sideways overflow,
// no accessibility violations (axe), and the main action of each page works. Needs @playwright/test and @axe-core/playwright,
// from a normal install or from the package.json named in PLAYWRIGHT_FROM.
// Usage: node tests/browser.mjs [--only=part-of-a-name] [--shots=folder] [--jobs=4]
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const need = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url), { chromium } = need("@playwright/test"), { default: Axe } = need("@axe-core/playwright");
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const ROOT = path.join(import.meta.dirname, ".."), shots = arg("shots"), only = arg("only");
const TYPES = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp", woff2: "font/woff2", xml: "application/xml", glb: "model/gltf-binary" };
const server = http.createServer((req, res) => {
  let file = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  const found = fs.existsSync(file);
  res.writeHead(found ? 200 : 404, { "content-type": TYPES[path.extname(found ? file : "404.html").slice(1)] ?? "application/octet-stream" });
  fs.createReadStream(found ? file : path.join(ROOT, "404.html")).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}/`;

// what each page is for
const said = (page, text) => page.waitForFunction((t) => document.getElementById("said").textContent.includes(t), text, { timeout: 5000 });
const ACTIONS = {
  "index.html": async (page) => {
    await page.locator("[data-plot]").scrollIntoViewIfNeeded(); await page.waitForSelector(".plot .cross");
    const before = await page.getAttribute(".plot .cross", "d");
    await page.selectOption(".plot select", "x y = c"); assert.notEqual(await page.getAttribute(".plot .cross", "d"), before);
    await page.locator(".contents summary").click(); await page.waitForSelector('.contents a:has-text("Benchmarks")');
    await page.keyboard.press("Escape"); assert.equal(await page.locator(".contents[open]").count(), 0);
  },
  "workshop/structures.html": async (page) => {
    await page.click("text=Reserve"); await said(page, "R-0004 is in");
    await page.click('[aria-label="Cancel R-0002"]'); await said(page, "R-0002 is cancelled");
    assert.equal(await page.evaluate(() => document.activeElement.id), "node-2");
    await page.click("text=Mark ready"); await said(page, "2 made ready from the front, 1 cancelled skipped");
    await page.click('[aria-label="Hand over R-0001"]'); await said(page, "handed over");
    await page.click("#undo"); await said(page, "Taken back");
    await page.click("#undo"); await said(page, "stack is empty");
    await page.click("#reset"); await said(page, "starts with three");
  },
  "workshop/trees.html": async (page) => {
    for (let i = 0; i < 40 && await page.isEnabled("#next"); i++) await page.click("#next");
    await said(page, "The tree is finished: cx^2 - 1");
    await page.fill("#text", "3x + (2"); await page.click("text=Build the tree"); await said(page, "is never closed");
    await page.click('#examples button:has-text("sin")'); await said(page, "Step 0"); await page.click("#play"); await said(page, "Step 1"); await page.click("#play");
  },
  "search.html": async (page) => {
    await page.fill("#q", "circular queue"); await page.waitForSelector("#found a"); await said(page, "found");
    await page.fill("#q", "zzzz"); await said(page, "Nothing found");
    await page.fill("#q", '<img src=x onerror="alert(1)">'); await said(page, "Nothing found");
    await page.fill("#q", "right angle"); await page.waitForSelector("#found mark");
  },
  "activity.html": async (page) => {
    await page.waitForFunction(() => document.getElementById("said").textContent.length > 20);
    const commit = { sha: "b".repeat(40), date: "2026-12-22T08:00:00Z", message: "Example <b>message</b>" };
    await page.route("**/data/activity.json", (r) => r.fulfill({ json: { generated: "2026-12-22T09:00:00Z", repos: [{ name: "example", commits: [commit, { ...commit, sha: "javascript:" }] }] } }));
    await page.reload(); await page.waitForSelector("#repos li"); assert.equal(await page.locator("#repos li").count(), 1); assert.equal(await page.locator("#repos b").count(), 0);
  },
  "paths.html": async (page) => {
    await page.click('a[href*="path=professor"]'); await page.waitForSelector(".path-bar"); await page.click('.path-bar a:has-text("Next")');
    await page.waitForURL(/trees\.html\?path=professor/); await page.waitForSelector(".path-bar"); await page.goBack(); await page.goBack();
  },
  "cv.html": async (page) => { assert.ok(await page.isVisible("#print")); const pdf = await page.pdf({ preferCSSPageSize: true }); assert.equal((pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) ?? []).length, 1, "the CV prints on one page"); },
};

const PAGES = [...fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8").matchAll(/<loc>https:\/\/ali-ioi\.github\.io\/(.*?)<\/loc>/g)].map((m) => m[1]).concat("search.html", "404.html", "no-such-page");
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
let failed = 0, count = 0;
const jobs = [];
for (const at of PAGES) {
    const file = at === "" || at.endsWith("/") ? `${at}index.html` : at;
    if (only && !file.includes(only)) continue;
    for (const [width, height] of [[390, 844], [1440, 900]]) for (const colorScheme of ["light", "dark"]) jobs.push(async () => {
      const context = await browser.newContext({ viewport: { width, height }, colorScheme }), page = await context.newPage(), wrong = [], name = `${file} ${width} ${colorScheme}`;
      await page.addInitScript(() => addEventListener("pagereveal", (e) => { window.__turn = e.viewTransition?.finished.catch(() => {}); }));
      // Chromium sometimes drops the page-turn animation and opens the next page plainly; it reports that as an error, and nothing is broken.
      page.on("pageerror", (e) => { if (!/^Transition was (aborted|skipped)/.test(e.message)) wrong.push(`error: ${e.message}`); });
      page.on("console", (m) => { if (m.type() === "error" && !(at === "no-such-page" && m.text().includes("404"))) wrong.push(`console: ${m.text()}`); });
      page.on("request", (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) wrong.push(`outside request: ${r.url()}`); });
      try {
        await page.goto(base + at, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready);
        if (shots) {
          await page.emulateMedia({ reducedMotion: "reduce", colorScheme });
          fs.mkdirSync(shots, { recursive: true }); await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(shots, `${file.replace(/[/.]/g, "-")}-${width}-${colorScheme}.png`), fullPage: !process.argv.includes("--fold") });
          await page.emulateMedia({ reducedMotion: "no-preference", colorScheme });
        }
        await ACTIONS[file]?.(page);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) wrong.push(`${over} px wider than the window`);
        await page.waitForTimeout(100); await page.evaluate(() => window.__turn);   // the next line would cut off a page turn
        await page.emulateMedia({ reducedMotion: "reduce", colorScheme }); await page.waitForTimeout(150);
        const { violations } = await new Axe({ page }).analyze();
        for (const v of violations) wrong.push(`axe ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`);
      } catch (e) { wrong.push(e.message.split("\n").slice(0, 3).join(" ")); }
      count++; if (wrong.length) failed++;
      console.log(`${wrong.length ? "FAIL" : "ok  "} ${name}${wrong.map((w) => `\n       ${w}`).join("")}`);
      await context.close();
    });
}
try {
  await Promise.all(Array.from({ length: Number(arg("jobs") ?? 4) }, async () => { while (jobs.length) await jobs.shift()(); }));
} finally { await browser.close(); server.close(); }
console.log(`${count - failed} of ${count} page checks passed`);
process.exit(failed ? 1 : 0);
