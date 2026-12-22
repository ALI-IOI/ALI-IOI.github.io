// Builds bench/structures.cpp against the cafeteria's own sources, runs it and writes bench/results.json.
// Usage: node bench/run.mjs <folder of CAFETERIA-PRE-ORDER-SYSTEM> [commit]       Needs git and g++.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [repo, commit = "5d377b9"] = process.argv.slice(2);
if (!repo) { console.error("Usage: node bench/run.mjs <cafeteria repository> [commit]"); process.exit(1); }
const run = (cmd, args, opt = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 26, ...opt });
const here = import.meta.dirname, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "structures-"));
try {
  const files = run("git", ["-C", repo, "ls-tree", "-r", "--name-only", commit, "src/ds"]).trim().split("\n");
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true });
    fs.writeFileSync(path.join(tmp, f), run("git", ["-C", repo, "show", `${commit}:${f}`]));
  }
  const flags = ["-std=c++17", "-O2", "-static"], exe = path.join(tmp, "structures.exe");
  run("g++", [...flags, "-I", path.join(tmp, "src"), path.join(here, "structures.cpp"), ...files.filter((f) => f.endsWith(".cpp")).map((f) => path.join(tmp, f)), "-o", exe]);
  const rows = JSON.parse(run(exe, []));
  const compiler = run("g++", ["--version"]).split(/\r?\n/)[0];
  const result = {
    date: new Date().toLocaleDateString("sv"), commit: run("git", ["-C", repo, "rev-parse", commit]).trim(),
    machine: { cpu: os.cpus()[0].model.trim(), memoryGB: Math.round(os.totalmem() / 2 ** 30), system: `${os.type()} ${os.release()}` },
    compiler, flags: flags.join(" "), rows,
  };
  fs.writeFileSync(path.join(here, "results.json"), JSON.stringify(result, null, 1).replace(/\{\n\s+"op": (.*),\n\s+"n": (.*),\n\s+"ns": (.*)\n\s+\}/g, '{ "op": $1, "n": $2, "ns": $3 }') + "\n");
  console.log(`${rows.length} rows written to bench/results.json`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
