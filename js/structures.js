// The cafeteria's four structures and the rules that use them, in JavaScript, for the structure theatre.
// Each function follows the C++ function of the same name (src/ds, src/core at commit 5d377b9), line for line where it can.
// tests/cafeteria.test.mjs replays one script on both and compares every state. Left out: clock, emails, waitlists, coupons.
export const MAX_MENU_ITEMS = 32, ACTION_STACK_CAPACITY = 50;

// ---- array: the menu (menu_array.cpp)
export const menuAt = (menu, i) => (i < 0 || i >= menu.count ? null : menu.items[i]);
export function menuAdd(menu, item) {
  if (menu.count >= MAX_MENU_ITEMS) return false;
  menu.items[menu.count++] = item;
  return true;
}
export const menuRemaining = (item) => item.dailyLimit - item.reservedToday;

// ---- linked list: every reservation (reservation_list.cpp)
export function rlAppend(list, user, itemIndex, quantity) {
  const node = { id: list.nextId, user, itemIndex, quantity, status: "Reserved", token: 0, next: null };
  if (list.tail === null) list.head = node; else list.tail.next = node;
  list.tail = node;
  list.size++;
  list.nextId = node.id + 1;
  return node;
}
export function rlFindById(list, id) {
  for (let cur = list.head; cur !== null; cur = cur.next) if (cur.id === id) return cur;
  return null;
}

// ---- circular queue: one per fresh dish (res_queue.cpp)
export const qInit = (capacity) => ({ slots: Array(capacity).fill(null), capacity, front: 0, rear: 0, count: 0 });
export function qEnqueue(q, r) {
  if (q.count === q.capacity) return false;
  q.slots[q.rear] = r;
  q.rear = (q.rear + 1) % q.capacity;
  q.count++;
  return true;
}
export function qDequeue(q) {
  if (q.count === 0) return null;
  const r = q.slots[q.front];
  q.front = (q.front + 1) % q.capacity;
  q.count--;
  return r;   // the old pointer stays in its slot, as in the C++: only front and count say what is live
}
export const qPeek = (q) => (q.count === 0 ? null : q.slots[q.front]);
export const qAt = (q, i) => (i < 0 || i >= q.count ? null : q.slots[(q.front + i) % q.capacity]);

// ---- stack: what staff did, latest on top (action_stack.cpp)
export function stPush(s, a) {
  if (s.top === ACTION_STACK_CAPACITY - 1) return false;
  s.items[++s.top] = a;
  return true;
}
export const stPop = (s) => (s.top === -1 ? null : s.items[s.top--]);

// ---- the rules (cafeteria.cpp, staff.cpp)
export function cafInit(capacity, dishes, perUserLimit = 2) {
  const caf = {
    menu: { items: [], count: 0 }, reservations: { head: null, tail: null, size: 0, nextId: 1 },
    cooking: [], reminders: qInit(capacity * MAX_MENU_ITEMS), history: { items: [], top: -1 },
    cookingCapacity: capacity, nextToken: 1, perUserLimit,
  };
  for (const [name, dailyLimit] of dishes) { menuAdd(caf.menu, { name, dailyLimit, reservedToday: 0 }); caf.cooking.push(qInit(capacity)); }
  return caf;
}

export function userPortionsToday(caf, user, itemIndex) {
  let total = 0;
  for (let r = caf.reservations.head; r !== null; r = r.next)
    if (r.user === user && r.itemIndex === itemIndex && r.status !== "Cancelled") total += r.quantity;
  return total;
}

export function reserve(caf, user, itemIndex, quantity) {
  const item = menuAt(caf.menu, itemIndex);
  if (item === null) return "BadItem";
  if (quantity < 1 || quantity > caf.perUserLimit) return "BadQuantity";
  if (quantity > menuRemaining(item)) return "SoldOut";
  if (userPortionsToday(caf, user, itemIndex) + quantity > caf.perUserLimit) return "UserLimit";
  if (caf.cooking[itemIndex].count + 1 > caf.cooking[itemIndex].capacity) return "QueueFull";
  const r = rlAppend(caf.reservations, user, itemIndex, quantity);
  r.token = caf.nextToken++;
  item.reservedToday += quantity;
  qEnqueue(caf.cooking[itemIndex], r);
  return "Ok";
}

export function cancelReservation(caf, user, id) {
  const r = rlFindById(caf.reservations, id);
  if (r === null) return "NotFound";
  if (r.user !== user) return "NotOwner";
  if (r.status !== "Reserved") return "NotCancellable";
  r.status = "Cancelled";   // stays in the cooking queue; skipped at the front
  caf.menu.items[r.itemIndex].reservedToday -= r.quantity;
  return "Ok";
}

// report is filled in like the C++ ReadyReport
export function markReady(caf, itemIndex, portions, report = {}) {
  Object.assign(report, { madeReady: 0, skipped: 0, leftWaiting: 0 });
  if (menuAt(caf.menu, itemIndex) === null) return "BadItem";
  if (portions < 0) return "InvalidValue";
  const q = caf.cooking[itemIndex];
  let portionsLeft = portions;
  while (q.count > 0) {
    const r = qPeek(q);
    if (r.status !== "Reserved") { qDequeue(q); report.skipped++; continue; }
    if (portions > 0 && r.quantity > portionsLeft) break;
    qDequeue(q);
    portionsLeft -= r.quantity;
    r.status = "Ready";
    qEnqueue(caf.reminders, r);
    report.madeReady++;
  }
  report.leftWaiting = q.count;
  return "Ok";
}

export const resCode = (id) => `R-${String(id).padStart(4, "0")}`;

export function markCollected(caf, id) {
  const r = rlFindById(caf.reservations, id);
  if (r === null) return "NotFound";
  if (r.status !== "Ready") return "NotReady";
  r.status = "Collected";   // leaves the reminder queue when it reaches the front
  stPush(caf.history, { type: "MarkCollected", itemIndex: r.itemIndex, reservationId: id, oldValue: 0,
    description: `Marked ${resCode(id)} (${caf.menu.items[r.itemIndex].name}) collected` });
  return "Ok";
}

export function setDailyLimit(caf, itemIndex, value) {
  const item = menuAt(caf.menu, itemIndex);
  if (item === null) return "BadItem";
  if (value < item.reservedToday || value > caf.cookingCapacity) return "InvalidValue";
  const a = { type: "SetDailyLimit", itemIndex, reservationId: 0, oldValue: item.dailyLimit,
    description: `Set ${item.name} daily limit ${item.dailyLimit} -> ${value}` };
  item.dailyLimit = value;
  stPush(caf.history, a);
  return "Ok";
}

function restore(caf, a) {
  if (a.type === "SetDailyLimit") {
    const item = menuAt(caf.menu, a.itemIndex);
    if (item === null || a.oldValue < item.reservedToday) return false;
    item.dailyLimit = a.oldValue;
    return true;
  }
  const r = rlFindById(caf.reservations, a.reservationId);
  if (r === null || r.status !== "Collected") return false;
  r.status = "Ready";
  let queued = false;   // it may still be in the reminder queue (collected entries leave lazily)
  for (let i = 0; i < caf.reminders.count; i++) queued ||= qAt(caf.reminders, i) === r;
  if (!queued) qEnqueue(caf.reminders, r);
  return true;
}

export function undoLast(caf) {
  const undone = stPop(caf.history);
  if (undone === null) return "NothingToUndo";
  if (!restore(caf, undone)) { stPush(caf.history, undone); return "UndoBlocked"; }
  return "Ok";
}

// Everything the theatre shows, as plain data: what the test compares with the C++.
export function snapshot(caf) {
  const list = [];
  for (let r = caf.reservations.head; r !== null; r = r.next) list.push([r.id, r.user, r.itemIndex, r.quantity, r.status, r.token]);
  const live = (q) => Array.from({ length: q.count }, (_, i) => qAt(q, i).id);
  return {
    menu: caf.menu.items.map((m) => [m.name, m.dailyLimit, m.reservedToday]), list,
    tail: caf.reservations.tail?.id ?? 0,
    cooking: caf.cooking.map((q) => [q.front, q.rear, q.count, live(q)]),
    reminders: live(caf.reminders),
    stack: caf.history.items.slice(0, caf.history.top + 1).map((a) => a.description),
  };
}
