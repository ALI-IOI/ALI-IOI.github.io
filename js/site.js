// The theme switch, the "Stop time" control, and the hand-off to the 3D book.
// The page is complete without this file and without the book.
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
if (!calm.matches && !navigator.connection?.saveData) {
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
if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
