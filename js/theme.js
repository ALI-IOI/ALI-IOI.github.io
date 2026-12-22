// Runs before the first paint so a saved theme never flashes.
try {
  const saved = localStorage.getItem("grimoire-theme");
  if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
} catch { /* storage blocked: follow the system setting */ }
