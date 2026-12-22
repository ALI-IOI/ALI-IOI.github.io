// Infinite Approximation's scanner and parser in JavaScript, for the expression-tree viewer.
// It follows src/Tokenizer.cpp, src/Parser.cpp and the "smart constructors" of src/Expr.cpp at commit 589e88a: same tokens,
// same tree, same messages. tests/parse.test.mjs compares it with what the C++ printed. The page runs this file, not the C++ engine.
const FUNCTIONS = ["asin", "acos", "atan", "sinh", "cosh", "tanh", "sqrt", "sin", "cos", "tan", "exp", "abs", "ln", "log"];
const MAX_INPUT = 300, MAX_DEPTH = 64;
export class InputError extends Error {}
const fail = (m) => { throw new InputError(m); };

// ---------------------------------------------------------------- the scanner
const SYMBOLS = [["−", "-"], ["×", "*"], ["·", "*"], ["⋅", "*"], ["²", "^2"], ["³", "^3"], ["π", "pi"]];
export const normalize = (s) => SYMBOLS.reduce((t, [from, to]) => t.replaceAll(from, to), s);
const isDigit = (c) => c >= "0" && c <= "9", isLetter = (c) => /^[a-z]$/i.test(c);

// Tokens are { type, text, value, pos }; pos counts from 1. A "*" the reader left out has implied: true.
export function tokenize(raw, param = "c") {
  const length = new TextEncoder().encode(raw).length;
  if (length > MAX_INPUT) fail(`The input is too long: ${length} characters, but at most ${MAX_INPUT} are allowed (the extra text starts at position ${MAX_INPUT + 1}).`);
  const s = normalize(raw), toks = [];
  let state = "START", buf = "", start = 0;
  const flush = () => {
    if (state === "INTEGER" || state === "FRACTION" || state === "EXPONENT") {
      if (buf === ".") fail(`A lone '.' at position ${start} is not a number.`);
      const value = Number(buf);
      if (!Number.isFinite(value)) fail(`The number at position ${start} is too large.`);
      toks.push({ type: "Number", text: buf, value, pos: start });
    } else if (state === "WORD") splitWord(buf, start, param, toks);
    buf = ""; state = "START";
  };
  for (let i = 0; i <= s.length; i++) {
    const ch = s[i] ?? "", pos = i + 1, digit = ch !== "" && isDigit(ch), letter = isLetter(ch);
    // transitions that continue the current token
    if (state === "INTEGER" && digit) { buf += ch; continue; }
    if (state === "INTEGER" && ch === ".") { buf += ch; state = "FRACTION"; continue; }
    if (state === "FRACTION" && digit) { buf += ch; continue; }
    if (state === "FRACTION" && ch === ".") fail(`The number at position ${start} has two decimal points.`);
    if ((state === "INTEGER" || state === "FRACTION") && buf !== "." && (ch === "e" || ch === "E")) {
      let j = i + 1;
      if (s[j] === "+" || s[j] === "-") j++;
      if (j < s.length && isDigit(s[j])) { buf += s.slice(i, j); i = j - 1; state = "EXPONENT"; continue; }
    }
    if (state === "EXPONENT" && digit) { buf += ch; continue; }
    if (state === "WORD" && letter) { buf += ch; continue; }

    flush();   // any other character ends the current token
    if (ch === "") break;
    if (" \t\n\r".includes(ch)) continue;
    if (digit || ch === ".") { state = ch === "." ? "FRACTION" : "INTEGER"; buf = ch; start = pos; continue; }
    if (letter) { state = "WORD"; buf = ch; start = pos; continue; }
    const type = "+-*/^".includes(ch) ? "Op" : "([{".includes(ch) ? "LParen" : ")]}".includes(ch) ? "RParen" : ch === "=" ? "Equals" : null;
    if (!type) fail(`The character '${ch}' at position ${pos} is not allowed. Use numbers, letters, + - * / ^ ( ) and =.`);
    toks.push({ type, text: ch, pos });
  }
  return impliedTimes(toks);
}

// A run of letters is split into known names, functions first, so "exp" is the function and not e*x*p.
function splitWord(word, pos, param, out) {
  for (let i = 0; i < word.length;) {
    const p = pos + i, f = FUNCTIONS.find((n) => word.startsWith(n, i));
    if (f) { out.push({ type: "Func", text: f, pos: p }); i += f.length; continue; }
    if (word.startsWith("pi", i)) { out.push({ type: "Const", text: "pi", value: Math.PI, pos: p }); i += 2; continue; }
    const ch = word[i++];
    if (ch === "x" || ch === "y" || ch === param) out.push({ type: "Var", text: ch, pos: p });
    else if (ch === "e") out.push({ type: "Const", text: "e", value: Math.E, pos: p });
    else fail(`Unknown symbol '${ch}' at position ${p}. Only x, y, the parameter ${param}, pi, e and functions such as sin, cos, exp, ln, sqrt are allowed. A family must have exactly one parameter.`);
  }
}

// "2x" means 2*x and "x(y+1)" means x*(y+1).
function impliedTimes(toks) {
  const ends = ["Number", "Var", "Const", "RParen"], starts = ["Number", "Var", "Const", "Func", "LParen"];
  return toks.flatMap((t, i) => (i > 0 && ends.includes(toks[i - 1].type) && starts.includes(t.type)
    ? [{ type: "Op", text: "*", pos: t.pos, implied: true }, t] : [t]));
}

// ---------------------------------------------------------------- the tree
// Nodes are { kind, ... }: Num (value, label), Var (name), Neg and Func (a), Add Sub Mul Div Pow (l, r).
// The constructors apply easy rules while building: 2*3 is stored as 6, 0+u as u.
const P = { Add: 1, Sub: 1, Mul: 2, Div: 2, Neg: 3, Pow: 4, Var: 5 };
const isNum = (n, v) => n.kind === "Num" && !n.label && (v === undefined || n.value === v);
const num = (value, label = "") => ({ kind: "Num", value, label });
const two = (kind, l, r) => ({ kind, l, r });

const neg = (a) => (isNum(a) ? num(-a.value) : a.kind === "Neg" ? a.a : { kind: "Neg", a });
function add(a, b) {
  if (isNum(a, 0)) return b;
  if (isNum(b, 0)) return a;
  if (isNum(a) && isNum(b)) return num(a.value + b.value);
  if (b.kind === "Neg") return sub(a, b.a);
  if (isNum(b) && b.value < 0) return sub(a, num(-b.value));
  if (a.kind === "Neg") return sub(b, a.a);
  return two("Add", a, b);
}
function sub(a, b) {
  if (isNum(b, 0)) return a;
  if (isNum(a, 0)) return neg(b);
  if (isNum(a) && isNum(b)) return num(a.value - b.value);
  if (b.kind === "Neg") return add(a, b.a);
  if (isNum(b) && b.value < 0) return add(a, num(-b.value));
  if (str(a) === str(b)) return num(0);
  return two("Sub", a, b);
}
function mul(a, b) {
  if (isNum(a, 0) || isNum(b, 0)) return num(0);
  if (isNum(a, 1)) return b;
  if (isNum(b, 1)) return a;
  if (isNum(a, -1)) return neg(b);
  if (isNum(b, -1)) return neg(a);
  if (isNum(a) && isNum(b)) return num(a.value * b.value);
  if (isNum(b)) return mul(b, a);   // number first
  if (a.kind === "Neg") return neg(mul(a.a, b));
  if (b.kind === "Neg") return neg(mul(a, b.a));
  if (isNum(a) && b.kind === "Mul" && isNum(b.l)) return mul(num(a.value * b.l.value), b.r);
  return two("Mul", a, b);
}
function div(a, b) {
  if (isNum(a, 0)) return num(0);
  if (isNum(b, 1)) return a;
  if (isNum(b, -1)) return neg(a);
  if (isNum(a) && isNum(b) && b.value !== 0) return num(a.value / b.value);
  if (a.kind === "Neg") return neg(div(a.a, b));
  if (b.kind === "Neg") return neg(div(a, b.a));
  if (str(a) === str(b)) return num(1);
  return two("Div", a, b);
}
function pow(a, b) {
  if (isNum(b, 0)) return num(1);
  if (isNum(b, 1)) return a;
  if (isNum(a, 1)) return num(1);
  if (isNum(a, 0) && isNum(b) && b.value > 0) return num(0);
  if (isNum(a) && isNum(b)) { const r = a.value ** b.value; if (Number.isFinite(r)) return num(r); }
  if (a.kind === "Num" && a.label === "e") return func("exp", b);   // e^u is stored as exp(u)
  if (a.kind === "Pow" && isNum(b) && isNum(a.r) && Number.isInteger(b.value) && Number.isInteger(a.r.value)) return pow(a.l, num(a.r.value * b.value));
  return two("Pow", a, b);
}
const EVAL = { ln: Math.log };
const round = (v) => (v < 0 ? -Math.round(-v) : Math.round(v));   // C++ rounds halves away from zero
function func(nameIn, a) {
  const name = nameIn === "log" ? "ln" : nameIn;
  if (name === "exp" && isNum(a, 0)) return num(1);
  if (name === "ln" && a.kind === "Num" && a.label === "e") return num(1);
  if (name === "ln" && a.kind === "Func" && a.name === "exp") return a.a;
  if (isNum(a)) {   // only whole results are folded, such as sin(0) = 0
    const r = (EVAL[name] ?? Math[name])(a.value);
    if (Number.isFinite(r) && Math.abs(r - round(r)) < 1e-12) return num(round(r));
  }
  return { kind: "Func", name, a };
}

// ---------------------------------------------------------------- printing, with the fewest brackets
export function formatNumber(v) {
  if (Number.isNaN(v)) return "NaN";
  if (!Number.isFinite(v)) return v > 0 ? "inf" : "-inf";
  const r = round(v), plain = (x) => (Object.is(x, -0) ? "-0" : String(BigInt(x)));
  if (Math.abs(v - r) < 1e-9 * Math.max(1, Math.abs(v)) && Math.abs(v) < 1e12) return plain(r);
  for (let q = 2; q <= 12; q++) {   // a small fraction, such as 0.5 as 1/2
    const p = round(v * q);
    if (Math.abs(v * q - p) < 1e-9 * Math.max(1, Math.abs(v * q))) return `${plain(p)}/${q}`;
  }
  const [m, e] = v.toExponential(5).split("e"), n = Number(e);   // the C printf format %.6g
  if (n < -4 || n >= 6) return `${m.includes(".") ? m.replace(/\.?0+$/, "") : m}e${n < 0 ? "-" : "+"}${String(Math.abs(n)).padStart(2, "0")}`;
  return String(Number(v.toPrecision(6)));
}
const prec = (n) => {
  if (n.kind === "Func") return n.name === "exp" ? P.Pow : 5;
  if (n.kind !== "Num") return P[n.kind];
  return n.label ? 5 : n.value < 0 ? P.Neg : formatNumber(n.value).includes("/") ? P.Mul : 5;
};
const wrap = (s, yes) => (yes ? `(${s})` : s);
export function str(n) {
  const p = prec(n);
  switch (n.kind) {
    case "Num": return n.label || formatNumber(n.value);
    case "Var": return n.name;
    case "Neg": return `-${wrap(str(n.a), prec(n.a) === P.Add || prec(n.a) === P.Neg)}`;
    case "Func": return funcStr(n);
    case "Pow": return `${wrap(str(n.l), prec(n.l) <= P.Pow)}^${wrap(str(n.r), prec(n.r) < 5)}`;
    case "Mul": {
      const l = wrap(str(n.l), prec(n.l) < P.Mul || (n.l.kind === "Num" && str(n.l).includes("/"))), r = wrap(str(n.r), prec(n.r) <= P.Neg);
      const dot = (/^[\d.]/.test(r) || n.l.kind === "Pow" || n.l.kind === "Func") && !(l.endsWith(")") && r.startsWith("("));
      return `${l}${dot ? "·" : ""}${r}`;
    }
    default: {
      const right = prec(n.r) < p || (prec(n.r) === p && n.kind !== "Add") || prec(n.r) === P.Neg;
      return `${wrap(str(n.l), prec(n.l) < p)}${{ Add: " + ", Sub: " - ", Div: "/" }[n.kind]}${wrap(str(n.r), right)}`;
    }
  }
}
function funcStr(n) {
  const s = str(n.a);
  if (n.name === "exp") return prec(n.a) === 5 ? `e^${s}` : `e^(${s})`;
  return n.name === "abs" ? `|${s}|` : n.name === "sqrt" ? `√(${s})` : `${n.name}(${s})`;
}

// ---------------------------------------------------------------- the parser: two stacks
const PRECEDENCE = { "+": 1, "-": 1, "*": 2, "/": 2, n: 3, "^": 4 };
const CLOSING = { "(": ")", "[": "]", "{": "}" };
const at = (pos) => ` at position ${pos}`;

function applyOp(e, vals) {
  const deeper = (d) => (d > MAX_DEPTH ? fail(`The expression is nested too deeply${at(e.pos)} (more than ${MAX_DEPTH} levels of functions, powers or operators inside each other).`) : d);
  if (e.op === "n" || e.op === "f") {
    const a = vals.pop();
    vals.push({ p: e.op === "n" ? neg(a.p) : func(e.func, a.p), depth: deeper(a.depth + 1) });
    return;
  }
  const b = vals.pop(), a = vals.pop(), depth = deeper(Math.max(a.depth, b.depth) + 1);
  if (e.op === "/" && isNum(b.p, 0)) fail(`Division by zero${at(e.pos)}.`);
  vals.push({ p: { "+": add, "-": sub, "*": mul, "/": div, "^": pow }[e.op](a.p, b.p), depth });
}

// watch(what) is called after each move with the two stacks as they stand; the viewer records it.
export function build(toks, watch = () => {}) {
  const ops = [], vals = [], top = () => ops.at(-1);
  const show = (note, token) => watch({ note, token, ops: ops.map((o) => ({ op: o.op, text: o.func ?? (o.op === "(" ? o.bracket : o.op) })), vals: vals.map((v) => v.p) });
  const apply = (token) => { const e = ops.pop(); applyOp(e, vals); show("apply", token); return e; };
  let expectOperand = true;   // true when the next token must start a value
  for (const [i, t] of toks.entries()) {
    switch (t.type) {
      case "Number": case "Const": case "Var":
        vals.push({ p: t.type === "Var" ? { kind: "Var", name: t.text } : num(t.value, t.type === "Const" ? t.text : ""), depth: 1 });
        expectOperand = false; show("value", i); break;
      case "Func":
        if (toks[i + 1]?.type !== "LParen") fail(`The function '${t.text}'${at(t.pos)} must be followed by a bracket, for example ${t.text}(x).`);
        ops.push({ op: "f", pos: t.pos, func: t.text }); show("function", i); break;
      case "LParen":
        ops.push({ op: "(", pos: t.pos, bracket: t.text }); expectOperand = true; show("open", i); break;
      case "RParen": {
        if (expectOperand) fail(toks[i - 1]?.type === "LParen" ? `Empty brackets '${toks[i - 1].text}${t.text}'${at(toks[i - 1].pos)}.` : `Something is missing before '${t.text}'${at(t.pos)}.`);
        while (ops.length && top().op !== "(") apply(i);
        if (!ops.length) fail(`Unbalanced brackets: '${t.text}'${at(t.pos)} has no matching opening bracket.`);
        if (CLOSING[top().bracket] !== t.text) fail(`Unbalanced brackets: '${top().bracket}'${at(top().pos)} is closed by '${t.text}'${at(t.pos)}.`);
        ops.pop(); show("close", i);
        if (top()?.op === "f") apply(i);
        expectOperand = false; break;
      }
      case "Op": {
        const op = t.text;
        if (expectOperand) {   // a sign, not a binary operator
          if (op === "+") { show("plus", i); break; }
          if (op === "-") { ops.push({ op: "n", pos: t.pos }); show("minus", i); break; }
          fail(`The operator '${op}'${at(t.pos)} has nothing on its left (two operators in a row?).`);
        }
        while (ops.length && top().op !== "(" && top().op !== "f"
          && (PRECEDENCE[top().op] > PRECEDENCE[op] || (PRECEDENCE[top().op] === PRECEDENCE[op] && op !== "^"))) apply(i);
        ops.push({ op, pos: t.pos }); expectOperand = true; show("operator", i); break;
      }
      default: fail(`Unexpected '='${at(t.pos)}.`);
    }
  }
  if (expectOperand) fail(toks.length ? "The expression ends with an operator; something is missing at the end." : "The expression is empty.");
  while (ops.length) {
    if (top().op === "(") fail(`Unbalanced brackets: '${top().bracket}'${at(top().pos)} is never closed.`);
    apply(toks.length);
  }
  return vals.at(-1).p;
}
export function parse(text, watch) {
  const toks = tokenize(text), equals = toks.find((t) => t.type === "Equals");
  if (equals) fail(`'=' is not allowed here${at(equals.pos)}.`);
  return { toks, tree: build(toks, watch) };
}
