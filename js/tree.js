// The expression-tree page: runs parse.js once, keeps every step it reports, and lets the visitor walk through them.
import { InputError, parse, str } from "./parse.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const svg = (tag, attrs, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
const EXAMPLES = ["c x^2 - 1", "2^3^2 x", "-x^2 + y^2", "sin(2x)/(x+1)", "8 - 4 - x", "3x + (2", "c/0"];
let toks = [], steps = [], now = 0, timer = 0;

function open(text) {
  stop();
  try {
    const found = [{ note: "start", token: -1, ops: [], vals: [] }];
    ({ toks } = parse(text, (s) => found.push(s)));
    steps = found; now = 0;
    $("step").max = steps.length - 1; $("work").hidden = false; show();
  } catch (e) {
    if (!(e instanceof InputError)) throw e;
    $("work").hidden = true; say(e.message, true);
  }
}
function say(text, bad = false) { $("said").textContent = text; $("said").classList.toggle("bad", bad); }

function explain(s, before) {
  const t = toks[s.token]?.text;
  switch (s.note) {
    case "start": return `${toks.length} tokens. Both stacks are empty.`;
    case "value": return `${t} is finished at once, so it goes on the right stack.`;
    case "function": return `The function ${t} waits for its bracket.`;
    case "open": return `${t} waits on the left stack until its partner arrives.`;
    case "close": return `${t} has found its partner. The bracket pair is gone; its content is one finished part.`;
    case "plus": return "This plus is only a sign, so it changes nothing.";
    case "minus": return "A value has to start here, so this minus is a sign. It waits for one part, not two.";
    case "operator": return `${t} now waits on the left stack: something stronger may follow.`;
    default: {
      const op = before.ops.at(-1), which = op.op === "n" ? "the sign −" : op.text, made = str(s.vals.at(-1));
      const why = s.token >= toks.length ? "The text has ended" : t === ")" || t === "]" || t === "}" ? (op.op === "f" ? "The bracket is closed" : `${t} closes the bracket`) : `${which} comes before ${t}`;
      return `${why}, so ${which} is applied. Result: ${made}.`;
    }
  }
}

function show() {
  const s = steps[now];
  say(`Step ${now} of ${steps.length - 1}. ${explain(s, steps[now - 1])}${now === steps.length - 1 ? ` The tree is finished: ${str(s.vals[0])}.` : ""}`);
  $("step").value = now; $("back").disabled = now === 0; $("next").disabled = now === steps.length - 1;
  $("tokens").replaceChildren(...toks.map((t, i) => {
    const li = el("li", [i < s.token && "past", i === s.token && "now", t.implied && "implied"].filter(Boolean).join(" "), t.text);
    if (i === s.token) li.setAttribute("aria-current", "step");
    if (t.implied) li.title = "Added by the scanner";
    return li;
  }));
  const pile = (id, rows, grew) => $(id).replaceChildren(...(rows.length ? rows.reverse().map((r, i) => el("li", !i && grew ? "is-new" : "", r)) : [el("li", "empty", "empty")]));
  pile("ops", s.ops.map((o) => (o.op === "n" ? "− (sign)" : o.text)), s.ops.length > (steps[now - 1]?.ops.length ?? 0));
  pile("vals", s.vals.map(str), s.note === "value" || s.note === "apply");
  grow(s.vals, s.note === "value" || s.note === "apply");
}

// ---- the drawing: leaves take the next free column, a parent sits over the middle of its children
const LABEL = { Neg: "−", Add: "+", Sub: "−", Mul: "×", Div: "÷", Pow: "^" };
const label = (n) => (n.kind === "Num" ? str(n) : n.kind === "Var" || n.kind === "Func" ? n.name : LABEL[n.kind]);
function grow(trees, last) {
  let x = 0, deep = 0;
  const lines = [], boxes = [];
  const place = (n, level, fresh) => {
    deep = Math.max(deep, level);
    const text = label(n), w = Math.max(34, text.length * 9.5 + 16), kids = [n.a, n.l, n.r].filter(Boolean).map((k) => place(k, level + 1, false));
    let cx = kids.length ? (kids[0].cx + kids.at(-1).cx) / 2 : x + w / 2;
    if (!kids.length) x += w + 14; else x = Math.max(x, cx + w / 2 + 14);
    const y = 26 + level * 62;
    for (const k of kids) lines.push(svg("line", { x1: cx, y1: y, x2: k.cx, y2: k.y }));
    const g = svg("g", { class: `${kids.length ? "" : "leafy"}${fresh ? " fresh" : ""}` });
    g.append(svg("rect", { x: cx - w / 2, y: y - 16, width: w, height: 32, rx: kids.length ? 16 : 0 }), svg("text", { x: cx, y }, text));
    boxes.push(g);
    return { cx, y };
  };
  trees.forEach((t, i) => { place(t, 0, last && i === trees.length - 1); x += 26; });
  if (!trees.length) { $("forest").replaceChildren(el("p", "", "Nothing yet.")); return; }
  const w = Math.ceil(x), h = 52 + deep * 62, pic = svg("svg", { viewBox: `-4 0 ${w + 8} ${h}`, width: w + 8, height: h, role: "img", "aria-label": `Tree of ${trees.map(str).join(", and tree of ")}` });
  pic.append(...lines, ...boxes);
  $("forest").replaceChildren(pic);
}

// ---- walking
const go = (n) => { now = Math.min(steps.length - 1, Math.max(0, n)); show(); };
function stop() { clearInterval(timer); timer = 0; $("play").textContent = "Play"; }
$("next").addEventListener("click", () => { stop(); go(now + 1); if ($("next").disabled) $("back").focus(); });
$("back").addEventListener("click", () => { stop(); go(now - 1); if ($("back").disabled) $("next").focus(); });
$("step").addEventListener("input", () => { stop(); go(Number($("step").value)); });
$("play").addEventListener("click", () => {
  if (timer) { stop(); return; }
  if (now === steps.length - 1) go(0);
  $("play").textContent = "Pause";
  timer = setInterval(() => { go(now + 1); if (now === steps.length - 1) stop(); }, 1100);
});
$("formula").addEventListener("submit", (e) => {
  e.preventDefault();
  const url = new URL(location.href); url.searchParams.set("f", $("text").value); history.replaceState(null, "", url);
  open($("text").value);
});
$("examples").append(...EXAMPLES.map((f) => {
  const b = el("button", "", f); b.type = "button";
  b.addEventListener("click", () => { $("text").value = f; $("formula").requestSubmit(); });
  return b;
}));
const asked = new URLSearchParams(location.search).get("f");
if (asked !== null) $("text").value = asked.slice(0, 400);
open($("text").value);
$("grower").hidden = false;
