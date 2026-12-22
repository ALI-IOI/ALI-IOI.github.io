// Runs the script in tests/fixtures/cafeteria-script.txt on the real cafeteria code and prints the result code and
// the whole state after every line, as JSON. js/structures.js must produce the same (tests/cafeteria.test.mjs).
// Build: see tests/cpp/README.md
#include "core/cafeteria.h"
#include <fstream>
#include <iostream>
#include <sstream>

static const char* name(Result r) {
    switch (r) {
        case Result::Ok: return "Ok";
        case Result::BadItem: return "BadItem";
        case Result::BadQuantity: return "BadQuantity";
        case Result::SoldOut: return "SoldOut";
        case Result::UserLimit: return "UserLimit";
        case Result::QueueFull: return "QueueFull";
        case Result::NotFound: return "NotFound";
        case Result::NotOwner: return "NotOwner";
        case Result::NotCancellable: return "NotCancellable";
        case Result::InvalidValue: return "InvalidValue";
        case Result::NothingToUndo: return "NothingToUndo";
        case Result::UndoBlocked: return "UndoBlocked";
        case Result::NotReady: return "NotReady";
        default: return "?";
    }
}
static void ids(const ResQueue& q) {
    std::cout << "[";
    for (int i = 0; i < q.count; i++) std::cout << (i ? "," : "") << qAt(q, i)->id;
    std::cout << "]";
}

int main(int argc, char** argv) {
    if (argc < 2) return 1;
    std::ifstream in(argv[1]);
    FakeClock clock;                                     // 08:30 on a fixed day, before the cutoff
    clock.set(2026, 12, 22, 8, 30, 0);
    static Cafeteria caf;
    NotificationList out;
    nlInit(out);
    std::string line;
    bool first = true;
    std::cout << "[";
    while (std::getline(in, line)) {
        std::istringstream s(line);
        std::string op, user;
        int a = 0, b = 0;
        if (!(s >> op) || op[0] == '#') continue;
        Result r = Result::Ok;
        bool undo;
        if (op == "init") { s >> a; cafInit(caf, &clock, a); continue; }
        if (op == "dish") {
            int index;
            s >> user >> a;
            r = addMenuItem(caf, "staff", "Fresh food", user, ItemKind::Fresh, 0, a, index);
            continue;
        }
        if (op == "reserve") { s >> user >> a >> b; r = reserve(caf, user, a, b, out, nullptr); }
        else if (op == "cancel") { s >> user >> a; r = cancelReservation(caf, user, a, out); }
        else if (op == "ready") { ReadyReport rep; s >> a >> b; r = markReady(caf, "staff", a, b, out, rep); }
        else if (op == "collect") { s >> a; r = markCollected(caf, "staff", a, undo); }
        else if (op == "limit") { s >> a >> b; r = setDailyLimit(caf, "staff", a, b, out, undo); }
        else if (op == "undo") { StaffAction act; r = undoLast(caf, "staff", out, act); }
        else return 2;
        std::cout << (first ? "\n" : ",\n") << "{\"op\":\"" << line << "\",\"result\":\"" << name(r) << "\",\"state\":{\"menu\":[";
        first = false;
        for (int i = 0; i < caf.menu.count; i++) {
            const MenuItem& m = caf.menu.items[i];
            std::cout << (i ? "," : "") << "[\"" << m.name << "\"," << m.dailyLimit << "," << m.reservedToday << "]";
        }
        std::cout << "],\"list\":[";
        for (Reservation* x = caf.reservations.head; x; x = x->next)
            std::cout << (x == caf.reservations.head ? "" : ",") << "[" << x->id << ",\"" << x->user << "\"," << x->itemIndex << ","
                      << x->quantity << ",\"" << statusName(x->status) << "\"," << x->token << "]";
        std::cout << "],\"tail\":" << (caf.reservations.tail ? caf.reservations.tail->id : 0) << ",\"cooking\":[";
        for (int i = 0; i < caf.menu.count; i++) {
            const ResQueue& q = caf.cooking[i];
            std::cout << (i ? "," : "") << "[" << q.front << "," << q.rear << "," << q.count << ",";
            ids(q);
            std::cout << "]";
        }
        std::cout << "],\"reminders\":";
        ids(caf.reminders);
        std::cout << ",\"stack\":[";
        for (int i = 0; i <= caf.history.top; i++) std::cout << (i ? "," : "") << "\"" << caf.history.items[i].description << "\"";
        std::cout << "]}}";
    }
    std::cout << "\n]\n";
    nlClear(out);
    cafFree(caf);
}
