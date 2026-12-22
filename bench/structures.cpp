// Times the cafeteria's hand-built structures (src/ds) at growing sizes and prints JSON.
// Built and run by bench/run.mjs. Each figure is the fastest of several runs: other programs only ever make a run slower.
#include "ds/action_stack.h"
#include "ds/menu_array.h"
#include "ds/res_queue.h"
#include "ds/reservation_list.h"
#include <chrono>
#include <cstdio>
#include <vector>

static volatile long long sink;   // keeps the compiler from removing work whose result is not used
static unsigned long long seed = 20261222;
static unsigned rnd() { seed = seed * 6364136223846793005ULL + 1442695040888963407ULL; return (unsigned)(seed >> 33); }

template <class Setup, class Work>
static double best(int runs, Setup setup, Work work) {   // nanoseconds
    double b = 1e300;
    for (int i = 0; i < runs; i++) {
        setup();
        auto t0 = std::chrono::steady_clock::now();
        work();
        double ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count();
        if (ns < b) b = ns;
    }
    return b;
}

static void fill(ReservationList& l, int n) {
    rlClear(l);
    rlInit(l);
    for (int i = 0; i < n; i++) rlAppend(l, "u", 0, 1, 0, 20261222);
}

static bool firstRow = true;
static void row(const char* op, int n, double nsPerOp) {
    std::printf("%s\n  {\"op\":\"%s\",\"n\":%d,\"ns\":%.3g}", firstRow ? "" : ",", op, n, nsPerOp);
    firstRow = false;
}

int main() {
    std::printf("[");
    ReservationList list, old;
    rlInit(list);
    rlInit(old);

    // the menu: at most 32 items, so the sizes stop there
    for (int n : {4, 8, 16, 32}) {
        MenuArray menu;
        menuInit(menu);
        for (int i = 0; i < n; i++) {
            MenuItem m{};
            m.name = "Item number " + std::to_string(1000 + i);
            menuAdd(menu, m);
        }
        const std::string last = menu.items[n - 1].name;
        const int K = 200000;
        row("menuAt", n, best(15, [] {}, [&] { for (int k = 0; k < K; k++) sink = menuAt(menu, k & (n - 1))->stock; }) / K);
        row("menuFindByName", n, best(15, [] {}, [&] { for (int k = 0; k < K; k++) sink = menuFindByName(menu, last); }) / K);
    }

    for (int n : {1000, 2000, 4000, 8000, 16000, 32000}) {
        row("rlAppend", n, best(15, [&] { rlClear(list); rlInit(list); }, [&] {
            for (int i = 0; i < n; i++) rlAppend(list, "u", 0, 1, 0, 20261222);
        }) / n);

        fill(list, n);
        const int K = 400;
        row("rlFindById", n, best(15, [] {}, [&] { for (int k = 0; k < K; k++) sink = rlFindById(list, 1 + rnd() % n)->id; }) / K);

        // A new day: every second node moves to the archive and the others stay, as reservations that are still Ready do.
        // First the way the code did it before commit 7eb884c (search by ID for each node), then as it is now (one pass).
        auto rollover = [&](bool byId) {
            Reservation *prev = nullptr, *r = list.head;
            while (r != nullptr) {
                Reservation* next = r->next;
                if (r->id % 2 == 0) rlAppendNode(old, byId ? rlUnlink(list, r->id) : rlUnlinkAfter(list, prev));
                else prev = r;
                r = next;
            }
        };
        auto fresh = [&] { rlClear(old); rlInit(old); fill(list, n); };
        row("rolloverSearch", n, best(n > 8000 ? 3 : 7, fresh, [&] { rollover(true); }));
        row("rolloverOnePass", n, best(15, fresh, [&] { rollover(false); }));

        row("rlSortNewestFirst", n, best(9, [&] {
            fill(list, n);
            for (Reservation* r = list.head; r; r = r->next) { r->day = 20260101 + rnd() % 365; r->reservedAt = rnd(); }
        }, [&] { rlSortNewestFirst(list); }));

        ResQueue q;
        qInit(q, n);
        Reservation some{};
        for (int i = 0; i < n / 2; i++) qEnqueue(q, &some);
        const int M = 200000;
        row("qEnqueue+qDequeue", n, best(15, [] {}, [&] { for (int k = 0; k < M; k++) { qEnqueue(q, &some); sink = qDequeue(q) != nullptr; } }) / M);
        qFree(q);
    }

    static ActionStack st;
    stInit(st);
    StaffAction a{};
    a.description = "Set Tehari daily limit 10 -> 20";
    for (int n : {1, 10, 25, 49}) {   // actions already on the stack; it holds 50
        while (stSize(st) < n) stPush(st, a);
        StaffAction out;
        const int M = 100000;
        row("stPush+stPop", n, best(15, [] {}, [&] { for (int k = 0; k < M; k++) { stPush(st, a); stPop(st, out); } }) / M);
    }
    std::printf("\n]\n");
    rlClear(list);
    rlClear(old);
}
