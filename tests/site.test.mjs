// The built pages: every local link and file exists, the security policy is in place, nothing private is mentioned.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { keep, tidy } from "../tools/activity.mjs";
import { PATHS } from "../js/paths.js";
import { qrMatrix } from "../tools/qr.mjs";
import { crossing, trace } from "../js/plot.js";

const ROOT = path.join(import.meta.dirname, "..");
const files = ["", "projects", "workshop", "notes"].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".html") && !f.startsWith("google")).map((f) => path.posix.join(d, f)));
const html = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(ROOT, f), "utf8")]));

test("local links, scripts and pictures point at files and headings that exist", () => {
  for (const [file, text] of Object.entries(html)) for (const [, to] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|data:)/.test(to)) continue;
    const [where, hash] = to.split("#"), clean = where.split("?")[0];
    let at = clean ? path.posix.normalize(clean.startsWith("/") ? clean.slice(1) || "." : path.posix.join(path.posix.dirname(file), clean)) : file;
    if (fs.existsSync(path.join(ROOT, at)) && fs.statSync(path.join(ROOT, at)).isDirectory()) at = path.posix.join(at, "index.html");
    assert.ok(fs.existsSync(path.join(ROOT, at)), `${file}: ${to}`);
    if (hash) assert.ok(html[at].includes(`id="${hash}"`), `${file}: ${to}`);
  }
});

test("share pictures exist", () => {
  for (const [file, text] of Object.entries(html)) for (const [, f] of text.matchAll(/og:image" content="https:\/\/ali-ioi\.github\.io\/([^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, f)), `${file}: ${f}`);
});

test("every page has a strict security policy and no inline script or style", () => {
  for (const [file, text] of Object.entries(html)) {
    const csp = text.match(/Content-Security-Policy" content="([^"]+)"/)?.[1] ?? "";
    assert.match(csp, /script-src 'self'/, file);
    assert.doesNotMatch(csp, /unsafe|\*|https?:/, file);
    assert.doesNotMatch(text, /<script(?![^>]*(?: src=|application\/ld\+json))|<style| style="| on[a-z]+="/, file);
  }
});

test("reading paths and the QR code", () => {
  for (const p of Object.values(PATHS)) for (const [f] of p.pages) assert.ok(html[f], f);
  assert.equal(qrMatrix("https://ali-ioi.github.io/").length, 25);
});

test("the plot's curves: circles for y = cx, and the ellipse x² + 2y² = 4.25 for y = cx²", () => {
  const lines = crossing({ tangent: (x, y) => [x, y] }), parabolas = crossing({ tangent: (x, y) => [x, 2 * y] });
  for (const [x, y] of trace(lines, 1, 1)) assert.ok(Math.abs(Math.hypot(x, y) - Math.SQRT2) < 1e-6);
  const ellipse = trace(parabolas, 1.5, 1);
  for (const [x, y] of ellipse) assert.ok(Math.abs(x * x + 2 * y * y - 4.25) < 1e-6);
  assert.ok(ellipse.length > 100);
});

test("recent work keeps the first line of a message and drops names and broken entries", () => {
  const sha = "a".repeat(40), commit = (message, date = "2026-12-22T00:00:00Z") => ({ sha, commit: { message, author: { name: "x", email: "x@example.org" }, committer: { date } } });
  const got = tidy("repo", [commit("First line\n\nbody"), commit("Recent work: update"), { ...commit("bad"), sha: "zz" }, commit("no date", "soon")]);
  assert.deepEqual(got, { name: "repo", commits: [{ sha, date: "2026-12-22T00:00:00Z", message: "First line" }] });
});

test("recent work keeps known entries when the job's own commits fill the answer", () => {
  const c = (n) => ({ sha: String(n).padStart(40, "0"), date: "2026-12-22T00:00:00Z", message: `m${n}` });
  assert.deepEqual(keep({ name: "r", commits: [] }, { name: "r", commits: [c(1), c(2)] }).commits, [c(1), c(2)]);
  assert.deepEqual(keep({ name: "r", commits: [c(3), c(2)] }, { name: "r", commits: [c(2), c(1)] }).commits, [c(3), c(2), c(1)]);
  assert.equal(keep({ name: "r", commits: [1, 2, 3, 4, 5, 6].map(c) }, undefined).commits.length, 6);
});
