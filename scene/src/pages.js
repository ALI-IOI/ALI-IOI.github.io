// Draws the ten page faces the leaves are printed with: four of running text and six plates, on a sheet of COLS by ROWS.
// The text is the page's own words, so nothing on the leaves is filler. Everything is drawn twice with the same strokes:
// ink on aged paper, and a mask of the ink alone, which is what glows at night.
import * as THREE from "three";
const W = 512, H = 768;
export const FACES = 10, COLS = 4, ROWS = 3;

const DISPLAY = '700 {}px "Cinzel Decorative"', BODY = '500 {}px "Cormorant Garamond"';
const INK = { ink: "#2a1a0c", red: "#7a1010", gold: "#94690a", paper: "#ecdcb4", display: DISPLAY, body: BODY };
const MASK = { ink: "#c4c4c4", red: "#fff", gold: "#fff", paper: "#000", display: DISPLAY, body: BODY };
const font = (f, px) => f.replace("{}", px);

export async function drawFaces(words, sheet) {
  await Promise.all([document.fonts.load(font(DISPLAY, 40)), document.fonts.load(font(BODY, 24))]).catch(() => {});
  const [map, glow] = [INK, MASK].map((k) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: W * COLS, height: H * ROWS }), g = canvas.getContext("2d");
    for (let i = 0; i < FACES; i++) {
      g.save();
      g.translate((i % COLS) * W, Math.floor(i / COLS) * H);
      g.beginPath(); g.rect(0, 0, W, H); g.clip();
      if (k === INK) paper(g, i, sheet); else { g.fillStyle = k.paper; g.fillRect(0, 0, W, H); }
      if (i < 4) text(g, k, words, i); else plate(g, k, i - 4);
      g.restore();
    }
    const t = new THREE.CanvasTexture(canvas); t.anisotropy = 8; return t;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, glow };
}

function random(seed) { let s = seed * 9301 + 49297; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// a photographed sheet lifted from kraft to parchment, then aged: browned edges, foxing, one tide-mark
function paper(g, seed, sheet) {
  const r = random(seed + 1);
  g.drawImage(sheet, 0, 0, W, H); g.fillStyle = "rgba(247,236,208,.66)"; g.fillRect(0, 0, W, H);
  for (const [x0, y0, x1, y1] of [[0, 0, 75, 0], [W, 0, W - 55, 0], [0, 0, 0, 68], [0, H, 0, H - 80]]) {
    const s = g.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, "rgba(90,54,20,.45)"); s.addColorStop(1, "rgba(96,58,22,0)"); g.fillStyle = s; g.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = r() * H, q = 2 + r() * r() * 20, s = g.createRadialGradient(x, y, 0, x, y, q);
    s.addColorStop(0, `rgba(110,66,24,${.1 + r() * .2})`); s.addColorStop(1, "rgba(110,66,24,0)"); g.fillStyle = s; g.fillRect(x - q, y - q, q * 2, q * 2);
  }
  const x = W * (.25 + r() * .5), y = H * (.25 + r() * .5), q = 60 + r() * 65;
  g.strokeStyle = "rgba(104,66,28,.2)"; g.lineWidth = 4; g.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, k = q * (1 + .12 * Math.sin(a * 3 + seed) + .07 * Math.sin(a * 7)); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.stroke();
}

function text(g, k, words, page) {
  const L = 62, R = W - 62, size = 25, step = 33;
  let y = 100, x = L, i = Math.floor(words.length * (.08 + .23 * page));
  while (!/^[A-Z][a-z]/.test(words[i % words.length])) i++;          // start where a sentence or name starts
  i %= words.length;
  g.fillStyle = k.red; g.font = font(k.display, 118); g.textBaseline = "alphabetic";
  const first = words[i].replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase() || "R";
  g.fillText(first, L, y + 74);
  const indent = L + g.measureText(first).width + 16;
  g.font = font(k.body, size); g.fillStyle = k.ink;
  for (let line = 0; y < H - 70; line++, y += step) {
    const from = line < 3 ? indent : L, row = [];
    let width = 0;
    while (true) {
      const w = words[i % words.length], add = g.measureText(w).width;
      if (row.length && width + add + row.length * 6 > R - from) break;
      row.push([w, add]); width += add; i++;
    }
    const gap = row.length > 1 ? Math.min(16, (R - from - width) / (row.length - 1)) : 0;
    x = from;
    for (const [w, add] of row) { g.fillStyle = (w.length > 9 && (i + w.length) % 5 === 0) ? k.red : k.ink; g.fillText(w, x, y); x += add + gap; }
  }
}

function plate(g, k, n) {
  const cx = W / 2, cy = H / 2 - 24, TAU = Math.PI * 2;
  g.strokeStyle = k.gold; g.lineWidth = 2; g.strokeRect(38, 38, W - 76, H - 76); g.lineWidth = 1; g.strokeRect(46, 46, W - 92, H - 92);
  const ring = (r, w = 2, c = k.ink) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); };
  g.textAlign = "center";
  if (n === 0) {                                       // the frontispiece: hours and their chords
    ring(190, 3); ring(176, 1); ring(96, 2, k.red);
    g.strokeStyle = k.gold; g.lineWidth = 1.4; g.beginPath();
    for (let i = 0; i < 12; i++) { const a = TAU * i / 12, b = TAU * (i + 5) / 12; g.moveTo(cx + 176 * Math.sin(a), cy - 176 * Math.cos(a)); g.lineTo(cx + 176 * Math.sin(b), cy - 176 * Math.cos(b)); }
    g.stroke();
  }
  if (n === 1) {                                       // chapter I: a circular queue, head and tail
    ring(190, 3); ring(118, 3);
    for (let i = 0; i < 12; i++) {
      const a = TAU * i / 12; g.strokeStyle = k.ink; g.lineWidth = 2; g.beginPath();
      g.moveTo(cx + 118 * Math.cos(a), cy + 118 * Math.sin(a)); g.lineTo(cx + 190 * Math.cos(a), cy + 190 * Math.sin(a)); g.stroke();
      if (i >= 7 || i < 1) { g.fillStyle = k.red; g.globalAlpha = .85; g.beginPath(); g.arc(cx, cy, 183, a + .05, a + TAU / 12 - .05); g.arc(cx, cy, 125, a + TAU / 12 - .05, a + .05, true); g.fill(); g.globalAlpha = 1; }
    }
    g.fillStyle = k.ink; g.font = font(k.body, 30);
    for (const [s, a] of [["head", TAU * 7.5 / 12], ["tail", TAU * .5 / 12]]) g.fillText(s, cx + 74 * Math.cos(a), cy + 74 * Math.sin(a) + 9);
  }
  if (n === 2) {                                       // chapter II: y = c x^2 and x^2/2 + y^2 = k, which cross at right angles
    g.save(); g.beginPath(); g.arc(cx, cy, 190, 0, TAU); g.clip();
    g.lineWidth = 2; g.strokeStyle = k.ink;
    for (const c of [-3, -1.2, -.5, -.18, .18, .5, 1.2, 3]) { g.beginPath(); for (let x = -2; x <= 2; x += .04) g.lineTo(cx + x * 95, cy - c * x * x * 95); g.stroke(); }
    g.strokeStyle = k.red; g.lineWidth = 2.6;
    for (const q of [.4, .8, 1.2, 1.6, 2]) { g.beginPath(); g.ellipse(cx, cy, q * 95 * Math.SQRT2, q * 95, 0, 0, TAU); g.stroke(); }
    g.restore(); ring(190, 3);
  }
  if (n === 3) {                                       // chapter III: a quadcopter plan and its flight path
    ring(190, 3); ring(182, 1);
    g.strokeStyle = k.red; g.lineWidth = 3; g.setLineDash([9, 8]); g.beginPath(); g.moveTo(cx - 150, cy + 100); g.bezierCurveTo(cx - 70, cy - 60, cx + 30, cy + 170, cx + 156, cy - 88); g.stroke(); g.setLineDash([]);
    g.strokeStyle = k.ink; g.lineWidth = 3;
    for (const [x, y] of [[-72, -72], [72, -72], [72, 72], [-72, 72]]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + x, cy + y); g.stroke(); g.beginPath(); g.arc(cx + x, cy + y, 44, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx + x, cy + y, 6, 0, TAU); g.fillStyle = k.ink; g.fill(); }
    g.fillStyle = k.paper; g.fillRect(cx - 24, cy - 34, 48, 68); g.strokeRect(cx - 24, cy - 34, 48, 68);
  }
  if (n === 4) {                                       // chapter IV: the tree of c x^2 - 1
    ring(190, 3); ring(182, 1);
    const at = { "−": [20, -120], "×": [-50, -30], 1: [90, -30], c: [-115, 60], "^": [15, 60], x: [-35, 140], 2: [65, 140] };
    g.strokeStyle = k.gold; g.lineWidth = 2.5; g.beginPath();
    for (const [a, b] of [["−", "×"], ["−", 1], ["×", "c"], ["×", "^"], ["^", "x"], ["^", 2]]) { g.moveTo(cx + at[a][0], cy + at[a][1]); g.lineTo(cx + at[b][0], cy + at[b][1]); }
    g.stroke(); g.font = font(k.body, 40);
    for (const [s, [x, y]] of Object.entries(at)) {
      g.beginPath(); g.arc(cx + x, cy + y, 29, 0, TAU); g.fillStyle = k.paper; g.fill(); g.strokeStyle = "−×^".includes(s) ? k.red : k.ink; g.stroke();
      g.fillStyle = k.ink; g.fillText(s, cx + x, cy + y + (s === "^" ? 20 : 12));
    }
  }
  if (n === 5) {                                       // chapter V: a page of text with notes in its margin
    g.strokeStyle = k.ink; g.lineWidth = 2; g.strokeRect(cx - 150, cy - 190, 300, 380);
    for (let i = 0; i < 13; i++) { const y = cy - 158 + i * 26; g.beginPath(); g.moveTo(cx - 60, y); g.lineTo(cx + (i % 5 === 4 ? 40 : 126), y); g.stroke(); }
    g.strokeStyle = k.red; g.lineWidth = 3;
    for (const [i, rows] of [[1, 3], [6, 2], [9, 3]]) {
      const y = cy - 158 + i * 26;
      for (let j = 0; j < rows; j++) { g.beginPath(); g.moveTo(cx - 134, y + j * 13); g.lineTo(cx - 88 - j * 9, y + j * 13); g.stroke(); }
      g.beginPath(); g.moveTo(cx - 80, y); g.lineTo(cx - 66, y); g.moveTo(cx - 73, y - 6); g.lineTo(cx - 65, y); g.lineTo(cx - 73, y + 6); g.stroke();
    }
  }
  g.fillStyle = k.red; g.font = font(k.body, 66); g.fillText(["", "I", "II", "III", "IV", "V"][n], cx, H - 92);
  g.textAlign = "left";
}
