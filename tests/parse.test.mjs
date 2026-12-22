// js/parse.js against the real C++: tests/fixtures/expressions.json was printed by tests/cpp/parse_trace.cpp.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { InputError, parse, str } from "../js/parse.js";

const cases = JSON.parse(fs.readFileSync(process.env.EXPRESSIONS ?? new URL("fixtures/expressions.json", import.meta.url), "utf8"));
const tree = (n) => (n.kind === "Num" || n.kind === "Var" ? str(n) : n.kind === "Neg" ? `(Neg ${tree(n.a)})`
  : n.kind === "Func" ? `(${n.name} ${tree(n.a)})` : `(${n.kind} ${tree(n.l)} ${tree(n.r)})`);

test(`the viewer's parser gives the C++ tokens, tree and messages for ${cases.length} inputs`, () => {
  for (const want of cases) {
    let got;
    try {
      const { toks, tree: t } = parse(want.in);
      got = { in: want.in, tokens: toks.map((k) => `${k.text}@${k.pos}`).join(" "), tree: tree(t), str: str(t) };
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      got = { in: want.in, error: e.message };
    }
    assert.deepEqual(got, want);
  }
});

test("each step of the trace shows both stacks, and the last holds one tree", () => {
  const steps = [];
  const { tree: t } = parse("c x^2 - 1", (s) => steps.push(s));
  assert.equal(str(t), "cx^2 - 1");
  assert.deepEqual(steps.at(-1).ops, []);
  assert.deepEqual(steps.at(-1).vals, [t]);
  assert.ok(steps.some((s) => s.ops.map((o) => o.op).join("") === "*^" && s.vals.length === 3));
});
