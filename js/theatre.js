// The structure theatre: buttons that run the rules in structures.js, and four drawings of what they changed.
import { ACTION_STACK_CAPACITY, cafInit, cancelReservation, markCollected, markReady, menuRemaining, reserve, resCode, setDailyLimit, undoLast } from "./structures.js";

const $ = (id) => document.getElementById(id), SLOTS = 8;
const DISHES = [["Khichuri", 8], ["Fried Rice", 5], ["Tehari", 6]];
const el = (tag, cls = "", text = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const svg = (tag, attrs, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };

let caf, fresh = null, turns = {};   // fresh: the order that just joined; turns: how far each ring's hands have gone round
const dish = () => Number($("dish").value), name = (i) => caf.menu.items[i].name;

const REFUSED = {
  SoldOut: "Refused: not enough portions left. The array says so before anything else is touched.",
  UserLimit: "Refused: two portions of a dish per person. The program walked the whole list to count this customer’s portions.",
  QueueFull: `Refused: the ring is full. All ${SLOTS} slots are taken, some of them by cancelled orders that have not reached the front.`,
  InvalidValue: `Refused: the limit cannot go below what is already reserved, or above ${SLOTS}.`,
  UndoBlocked: "Undo refused: the old limit is lower than what is reserved now. The action went back on the stack.",
  NothingToUndo: "Nothing to undo: the stack is empty.",
};
function say(result, done) {
  $("said").textContent = result === "Ok" ? done : REFUSED[result] ?? result;
  $("said").classList.toggle("bad", result !== "Ok");
}

// ---- the four drawings
function drawArray() {
  $("array").replaceChildren(...caf.menu.items.map((m, i) => {
    const li = el("li", i === dish() ? "on" : ""), meter = el("meter");
    meter.max = Math.max(1, m.dailyLimit); meter.value = m.reservedToday; meter.setAttribute("aria-label", `${m.name}, portions reserved`);
    li.append(el("span", "at", `[${i}]`), el("strong", "", m.name), el("span", "", `${m.reservedToday} of ${m.dailyLimit} reserved, ${menuRemaining(m)} left`), meter);
    return li;
  }));
}

const point = (r, a) => [150 + r * Math.sin(a), 150 - r * Math.cos(a)].map((v) => v.toFixed(1)).join(" ");
function drawRing() {
  const i = dish(), q = caf.cooking[i], step = Math.PI * 2 / q.capacity;
  $("ring-dish").textContent = `${name(i)}, cooking`;
  const pic = svg("svg", { viewBox: "0 0 300 324", role: "img", "aria-label": `Ring of ${q.capacity} slots. Front at slot ${q.front}, rear at slot ${q.rear}, ${q.count} in use.` });
  q.slots.forEach((r, s) => {
    const a = s * step, b = a + step, mid = a + step / 2, live = (s - q.front + q.capacity) % q.capacity < q.count;
    pic.append(svg("path", { class: `slot${live ? " live" : r ? " off" : ""}`, d: `M${point(140, a)}A140 140 0 0 1 ${point(140, b)}L${point(76, b)}A76 76 0 0 0 ${point(76, a)}Z` }));
    const [x, y] = point(115, mid).split(" ").map(Number);
    if (r) pic.append(svg("text", { x, y: y + 5, class: !live ? "old" : r.status === "Cancelled" ? "gone" : "" }, resCode(r.id)));
    const [ix, iy] = point(85, mid).split(" ").map(Number);
    pic.append(svg("text", { x: ix, y: iy + 4, class: "index" }, s));
  });
  // the hands keep turning the same way when an index wraps from the last slot to 0
  const t = turns[i], turn = (key, at) => { const from = t[key]; t[key] += (at - (from % q.capacity) + q.capacity) % q.capacity; return [from, t[key]].map((n) => `rotate(${(n + .5) * 360 / q.capacity}deg)`); };
  for (const [key, at, long] of [["rear", q.rear, 52], ["front", q.front, 68]]) {
    const [from, to] = turn(key, at), hand = svg("path", { class: `hand ${key}`, d: `M150 150V${150 - long}m-6 9 6-9 6 9` });
    hand.style.transform = from; pic.append(hand);
    if (from !== to) requestAnimationFrame(() => requestAnimationFrame(() => { hand.style.transform = to; }));
  }
  pic.append(svg("text", { x: 75, y: 316, class: "key-front" }, `front = ${q.front}`), svg("text", { x: 150, y: 316 }, `count = ${q.count}`), svg("text", { x: 225, y: 316, class: "key-rear" }, `rear = ${q.rear}`));
  $("ring").replaceChildren(pic);
}

function drawList() {
  const nodes = [];
  for (let r = caf.reservations.head; r !== null; r = r.next) {
    const li = el("li", `${r.status}${r.id === fresh ? " is-new" : ""}`), node = r;
    li.id = `node-${r.id}`; li.tabIndex = -1;
    li.append(el("b", "", resCode(r.id)), el("span", "", `${r.user}, ${r.quantity} × ${name(r.itemIndex)}`), el("span", "", r.status));
    const ends = [r === caf.reservations.head && "head", r === caf.reservations.tail && "tail"].filter(Boolean).join(", ");
    if (ends) li.append(el("span", "end", ends));
    if (r.status === "Reserved" || r.status === "Ready") {
      const ready = r.status === "Ready", b = el("button", "", ready ? "Hand over" : "Cancel");
      b.type = "button"; b.setAttribute("aria-label", `${ready ? "Hand over" : "Cancel"} ${resCode(r.id)}`);
      b.addEventListener("click", () => (ready ? collect(node) : cancel(node)));
      li.append(b);
    }
    nodes.push(li);
  }
  $("list").replaceChildren(...(nodes.length ? nodes : [el("li", "empty", "head = tail = null")]));
  if (fresh) $("list").scrollTop = $("list").scrollHeight;
}

let height = 0;
function drawStack() {
  const { items, top } = caf.history, list = items.slice(0, top + 1).reverse().map((a, i) => el("li", i === 0 && top + 1 > height ? "is-new" : "", a.description));
  height = top + 1;
  $("stack").replaceChildren(...(list.length ? list : [el("li", "empty", `Empty. It holds up to ${ACTION_STACK_CAPACITY} actions.`)]));
}
function draw() {
  $("limit").value = caf.menu.items[dish()].dailyLimit;
  drawArray(); drawRing(); drawList(); drawStack(); fresh = null;
}

// ---- what the buttons do
function cancel(r) {
  const result = cancelReservation(caf, r.user, r.id);
  say(result, `${resCode(r.id)} is cancelled. List: its status changed. Array: ${r.quantity} back on ${name(r.itemIndex)}. Ring: untouched, the entry is skipped when it reaches the front.`);
  draw(); $(`node-${r.id}`).focus({ preventScroll: true });
}
function collect(r) {
  say(markCollected(caf, r.id), `${resCode(r.id)} is handed over. List: its status changed. Stack: the action is on top, so staff can undo it.`);
  draw(); $(`node-${r.id}`).focus({ preventScroll: true });
}
$("order").addEventListener("submit", (e) => {
  e.preventDefault();
  const i = dish(), slot = caf.cooking[i].rear, result = reserve(caf, $("who").value, i, Number($("portions").value));
  if (result === "Ok") fresh = caf.reservations.tail.id;
  say(result, `${resCode(fresh ?? 0)} is in. Array: ${name(i)} has ${menuRemaining(caf.menu.items[i])} left. List: a new tail. Ring: slot ${slot}, and the rear moved on.`);
  draw();
});
$("staff").addEventListener("submit", (e) => {
  e.preventDefault();
  const i = dish();
  if (e.submitter?.value === "limit") {
    const value = Number($("limit").value);
    say(setDailyLimit(caf, i, value), `The daily limit of ${name(i)} is ${value}. Array: one field changed. Stack: the old value is on top.`);
  } else {
    const report = {}, result = markReady(caf, i, Number($("cooked").value), report);
    say(result, report.madeReady + report.skipped === 0
      ? (report.leftWaiting ? "Nobody was served: the first order needs more portions than were cooked, and later orders may not overtake it." : `Nobody is waiting for ${name(i)}.`)
      : `${report.madeReady} made ready from the front, ${report.skipped} cancelled skipped, ${report.leftWaiting} still in the ring. The front moved ${report.madeReady + report.skipped}.`);
  }
  draw();
});
$("undo").addEventListener("click", () => {
  const top = caf.history.items[caf.history.top]?.description;
  say(undoLast(caf), `Taken back: ${top}.`); draw();
});
$("dish").addEventListener("change", draw);
$("reset").addEventListener("click", start);

function start() {
  caf = cafInit(SLOTS, DISHES);
  turns = DISHES.map(() => ({ front: 0, rear: 0 })); height = 0;
  $("dish").replaceChildren(...DISHES.map(([n], i) => new Option(n, i)));
  for (const [who, i, n] of [["A", 0, 1], ["B", 0, 2], ["C", 1, 1]]) reserve(caf, who, i, n);
  say("Ok", "The day starts with three orders. Reserve another, or cancel one of these."); draw();
}
start();
$("theatre").hidden = false;
