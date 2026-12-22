// Search over data/search.json, which the build makes from the text of every page.
const $ = (id) => document.getElementById(id);
let index = null;
const say = (t) => { $("said").textContent = t; };
const load = async () => {
  if (index) return index;
  const r = await fetch("data/search.json");
  if (!r.ok) throw new Error(r.status);
  index = (await r.json()).map((e) => ({ ...e, low: `${e.p} ${e.h} ${e.x}`.toLowerCase(), head: `${e.p} ${e.h}`.toLowerCase() }));
  return index;
};

// Every word has to appear. A word in a heading counts for more than one in the text.
export function rank(entries, words) {
  return entries.filter((e) => words.every((w) => e.low.includes(w)))
    .map((e) => ({ e, score: words.reduce((s, w) => s + (e.head.includes(w) ? 10 : 0) + Math.min(5, e.low.split(w).length - 1), 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 30).map((r) => r.e);
}
function marked(node, text, words) {
  const low = text.toLowerCase();
  for (let at = 0; at < text.length;) {
    let hit = -1, len = 0;
    for (const w of words) { const i = low.indexOf(w, at); if (i >= 0 && (hit < 0 || i < hit || (i === hit && w.length > len))) { hit = i; len = w.length; } }
    if (hit < 0) { node.append(text.slice(at)); break; }
    const m = document.createElement("mark"); m.textContent = text.slice(hit, hit + len);
    node.append(text.slice(at, hit), m); at = hit + len;
  }
  return node;
}
function piece(text, words) {   // the text around the first word found
  const at = Math.max(0, Math.min(...words.map((w) => text.toLowerCase().indexOf(w)).filter((i) => i >= 0), text.length) - 70);
  const from = at && at < text.length ? text.indexOf(" ", at) + 1 : 0, cut = text.slice(from, from + 220);
  return `${from ? "… " : ""}${cut.length < 220 ? cut : `${cut.slice(0, cut.lastIndexOf(" "))} …`}`;
}

let asked = 0;
async function search(q) {
  const mine = ++asked, words = [...new Set(q.toLowerCase().split(/\s+/).filter(Boolean))];
  $("found").replaceChildren();
  if (!words.length) { say("Type a word, such as queue, tree or angle."); return; }
  let hits;
  try { hits = rank(await load(), words); } catch { if (mine === asked) say("The search index could not be loaded. Check your connection and try again."); return; }
  if (mine !== asked) return;
  say(hits.length ? `${hits.length} ${hits.length === 1 ? "place" : "places"} found.` : "Nothing found. Try one shorter word.");
  $("found").append(...hits.map((e) => {
    const li = document.createElement("li"), a = document.createElement("a"), p = document.createElement("p");
    a.href = e.u; marked(a, e.h ? `${e.p}: ${e.h}` : e.p, words); marked(p, piece(e.x, words), words);
    li.append(a, p); return li;
  }));
}
const remember = (q) => { const u = new URL(location.href); q ? u.searchParams.set("q", q) : u.searchParams.delete("q"); history.replaceState(null, "", u); };
let wait = 0;
$("q").addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => { remember($("q").value.trim()); search($("q").value); }, 150); });
$("find").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(wait); remember($("q").value.trim()); search($("q").value); });
$("q").value = (new URLSearchParams(location.search).get("q") ?? "").slice(0, 80);
$("find").hidden = false; $("q").focus();
search($("q").value);
