// js/structures.js against the real C++: tests/fixtures/cafeteria-trace.json was printed by tests/cpp/cafeteria_trace.cpp.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as caf from "../js/structures.js";

const read = (f) => fs.readFileSync(process.env[f] ?? new URL(`fixtures/${f}`, import.meta.url), "utf8");

test("the theatre's structures end in the same state as the C++ after every action", () => {
  const trace = JSON.parse(read("cafeteria-trace.json"));
  let c = null, capacity = 0, at = 0;
  const dishes = [];
  for (const line of read("cafeteria-script.txt").split(/\r?\n/)) {
    const [op, ...w] = line.split(" "), n = w.map(Number);
    if (!op || op[0] === "#") continue;
    if (op === "init") { capacity = n[0]; continue; }
    if (op === "dish") { dishes.push([w[0], n[1]]); continue; }
    c ??= caf.cafInit(capacity, dishes);
    const result = {
      reserve: () => caf.reserve(c, w[0], n[1], n[2]), cancel: () => caf.cancelReservation(c, w[0], n[1]),
      ready: () => caf.markReady(c, n[0], n[1]), collect: () => caf.markCollected(c, n[0]),
      limit: () => caf.setDailyLimit(c, n[0], n[1]), undo: () => caf.undoLast(c),
    }[op]();
    const want = trace[at++];
    assert.equal(line, want.op);
    assert.equal(result, want.result, `line ${at}: ${line}`);
    assert.deepEqual(caf.snapshot(c), want.state, `line ${at}: ${line}`);
  }
  assert.equal(at, trace.length);
  const seen = new Set(trace.map((t) => t.result));
  for (const r of ["Ok", "QueueFull", "UndoBlocked", "SoldOut", "UserLimit"]) assert.ok(seen.has(r), `the script reaches ${r}`);
});

test("a full undo stack refuses the push and changes nothing", () => {
  const s = { items: [], top: -1 };
  for (let i = 0; i < caf.ACTION_STACK_CAPACITY; i++) assert.equal(caf.stPush(s, i), true);
  assert.equal(caf.stPush(s, 99), false);
  assert.equal(caf.stPop(s), 49);
});
