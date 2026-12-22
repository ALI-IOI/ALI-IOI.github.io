// The theme switch, the contents list, the reading path, the "Stop time" control, and the hand-off to the 3D book.
// Every page is complete without this file and without the book, which only the title page has.
const root = document.documentElement;
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isNight = () => (root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches);
let book = null;

const themeButton = document.getElementById("theme");
const themeColor = document.querySelectorAll('meta[name="theme-color"]');
function paintTheme() {
  const night = isNight();
  themeButton.textContent = night ? "Day pages" : "Black pages";
  if (root.dataset.theme) for (const m of themeColor) m.content = night ? "#0B0908" : "#EFE3C6";
  book?.setNight(night);
}
themeButton.hidden = false;
themeButton.addEventListener("click", () => {
  root.dataset.theme = isNight() ? "light" : "dark";
  try { localStorage.setItem("grimoire-theme", root.dataset.theme); } catch { /* this visit only */ }
  paintTheme();
});
systemDark.addEventListener("change", paintTheme);
paintTheme();

const contents = document.querySelector(".contents");
document.addEventListener("click", (e) => { if (contents.open && !contents.contains(e.target)) contents.open = false; });
contents.addEventListener("keydown", (e) => { if (e.key === "Escape" && contents.open) { contents.open = false; contents.querySelector("summary").focus(); } });
contents.addEventListener("focusout", (e) => { if (e.relatedTarget && !contents.contains(e.relatedTarget)) contents.open = false; });

// ---- ?path=… : a bar that leads to the next page of a reading path
const wanted = new URLSearchParams(location.search).get("path");
if (wanted) import("./paths.js").then(({ PATHS }) => {
  if (!Object.hasOwn(PATHS, wanted)) return;
  const { name, pages } = PATHS[wanted], base = new URL("../", import.meta.url);
  const file = decodeURI(location.pathname).slice(base.pathname.length).replace(/(^|\/)$/, "$1index.html"), i = pages.findIndex(([f]) => f === file || f === `${file}.html`);
  if (i < 0) return;
  const bar = document.createElement("nav"), box = document.createElement("div"), where = document.createElement("p"), next = document.createElement("a"), leave = document.createElement("a");
  bar.className = "path-bar"; bar.setAttribute("aria-label", "Reading path"); box.className = "wrap";
  where.textContent = `${name}: page ${i + 1} of ${pages.length}`;
  const following = pages[i + 1];
  next.className = "next"; next.href = new URL(following ? `${following[0]}?path=${wanted}` : "paths.html", base); next.textContent = following ? `Next: ${following[1]}` : "The end. Other paths";
  leave.href = location.pathname; leave.textContent = "Leave the path";
  box.append(where, next, ...(following ? [leave] : [])); bar.append(box);
  document.querySelector("main").after(bar);
}).catch(() => { /* the page reads the same without the bar */ });

// ---- the plot in chapter II, fetched when it is about to come on screen
const plot = document.querySelector("[data-plot]");
if (plot) new IntersectionObserver((seen, watcher) => {
  if (!seen.some((e) => e.isIntersecting)) return;
  watcher.disconnect(); import("./plot.js").then((m) => m.mount(plot)).catch(() => { /* the link under it stays */ });
}, { rootMargin: "600px" }).observe(plot);

const stage = document.getElementById("stage");
const stopButton = document.getElementById("stop-time");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

function setStopped(stopped) {
  root.classList.toggle("time-stopped", stopped);
  stopButton.textContent = stopped ? "Let time run" : "Stop time";
  book?.setStopped(stopped);
}

function wants3d() {
  if (calm.matches || navigator.connection?.saveData) return false;
  const probe = document.createElement("canvas").getContext("webgl2");
  probe?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(probe);
}

// "Stop time" holds the drifting pages too (js/journey.js), so it is there whenever anything moves, with or without the book
if (stopButton && !calm.matches && !navigator.connection?.saveData) {
  stopButton.hidden = false;
  stopButton.addEventListener("click", () => setStopped(!root.classList.contains("time-stopped")));
  calm.addEventListener("change", () => { if (calm.matches) setStopped(true); });
}

async function openBook() {
  if (!wants3d()) return;
  const { createBook } = await import("./scene.js");
  book = await createBook({
    stage,
    night: isNight(),
    chapters: [...document.querySelectorAll(".chapter")],
    onFirstFrame: () => stage.classList.add("is-live"),
    onLost: () => { stage.classList.remove("is-live"); book = null; },
  });
  book.setNight(isNight());
  if (root.classList.contains("time-stopped")) book.setStopped(true);
}
const start = () => openBook().catch((e) => console.warn("The 3D book could not open; the still picture stays.", e));
if (stage) { if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true }); }
