// Copies the code excerpts shown on the site out of the project repositories, at fixed public commits, into
// pages/excerpts.json. The site is built from that file, so the build itself needs no other repository.
// Usage: node tools/excerpts.mjs <folder that holds the three repositories>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const COMMITS = {
  "CAFETERIA-PRE-ORDER-SYSTEM": "5d377b9de8686c396902829db7e2fe95263e6df3",
  "INFINITE-APPROXIMATION": "589e88a6c45c4b00e10266498aa3b25302ec3660",
  "RIHITOS-JOURNAL": "e1c1c5af1082e30256ce4c51d768ddbdb18f4729",
};
const CAFE = "CAFETERIA-PRE-ORDER-SYSTEM", INF = "INFINITE-APPROXIMATION", LOG = "RIHITOS-JOURNAL";
// id: [repository, file, first line, last line]
export const EXCERPTS = {
  "caf-append": [CAFE, "src/ds/reservation_list.cpp", 11, 21],
  "caf-queue": [CAFE, "src/ds/res_queue.cpp", 32, 46],
  "caf-book": [CAFE, "src/core/cafeteria.cpp", 117, 130],
  "caf-cancel": [CAFE, "src/core/cafeteria.cpp", 250, 252],
  "caf-ready": [CAFE, "src/core/cafeteria.cpp", 308, 325],
  "caf-undo": [CAFE, "src/core/staff.cpp", 152, 162],
  "caf-rollover": [CAFE, "src/core/cafeteria.cpp", 381, 392],
  "caf-nostl": [CAFE, "tools/check_no_stl.cmake", 4, 16],
  "caf-worker": [CAFE, "web-demo/cafe-worker.js", 31, 46],
  "caf-pipe": [CAFE, "src/email/email.cpp", 212, 221],
  "inf-scan": [INF, "src/Tokenizer.cpp", 84, 101],
  "inf-pop": [INF, "src/Parser.cpp", 128, 145],
  "inf-power": [INF, "src/Expr.cpp", 294, 305],
  "inf-check": [INF, "src/Solver.cpp", 74, 87],
  "inf-rk4": [INF, "src/Solver.cpp", 240, 251],
  "inf-angle": [INF, "src/Verifier.cpp", 48, 67],
  "inf-stop": [INF, "web/app.js", 57, 63],
  "log-url": [LOG, "js/safe.js", 9, 13],
  "log-merge": [LOG, "js/app.js", 731, 731],
  "log-push": [LOG, "js/app.js", 745, 749],
  "log-zones": [LOG, "scene/src/ascii.js", 28, 45],
  "log-gates": [LOG, "scene/src/flight.js", 40, 46],
};

if (process.argv[1] === import.meta.filename) {
  const root = process.argv[2];
  if (!root) { console.error("Usage: node tools/excerpts.mjs <folder with the repositories>"); process.exit(1); }
  const out = {};
  for (const [id, [repo, file, from, to]] of Object.entries(EXCERPTS)) {
    const text = execFileSync("git", ["-C", path.join(root, repo), "show", `${COMMITS[repo]}:${file}`], { encoding: "utf8", maxBuffer: 1 << 26 });
    const lines = text.split(/\r?\n/).slice(from - 1, to), indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    out[id] = { repo, commit: COMMITS[repo], file, from, to, code: lines.map((l) => l.slice(indent)).join("\n") };
  }
  fs.writeFileSync(new URL("../pages/excerpts.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
  console.log(`${Object.keys(out).length} excerpts written`);
}
