// Parses each line of tests/fixtures/expressions.txt with the real C++ scanner and parser and prints its tokens, its tree
// and its printed form (or the error message) as JSON. js/parse.js must give the same (tests/parse.test.mjs).
// Build: see tests/cpp/README.md
#include "Parser.h"
#include <fstream>
#include <iostream>
using namespace ot;

static std::string tree(const Ptr& p) {
    auto two = [&](const char* name) {
        const Binary& b = static_cast<const Binary&>(*p);
        return std::string("(") + name + " " + tree(b.l) + " " + tree(b.r) + ")";
    };
    switch (p->kind()) {
        case Kind::Num: case Kind::Var: return p->str();
        case Kind::Neg: return "(Neg " + tree(static_cast<const Neg&>(*p).a) + ")";
        case Kind::Func: return "(" + static_cast<const Func&>(*p).name + " " + tree(static_cast<const Func&>(*p).a) + ")";
        case Kind::Add: return two("Add");
        case Kind::Sub: return two("Sub");
        case Kind::Mul: return two("Mul");
        case Kind::Div: return two("Div");
        case Kind::Pow: return two("Pow");
    }
    return "?";
}
static std::string quote(const std::string& s) {
    std::string o = "\"";
    for (char c : s) { if (c == '"' || c == '\\') o += '\\'; o += c; }
    return o + "\"";
}

int main(int argc, char** argv) {
    if (argc < 2) return 1;
    std::ifstream in(argv[1]);
    std::string line;
    bool first = true;
    std::cout << "[";
    while (std::getline(in, line)) {
        std::cout << (first ? "\n" : ",\n") << "{\"in\":" << quote(line);
        first = false;
        try {
            std::string toks;
            for (const Token& t : Tokenizer('c').tokenize(line)) toks += (toks.empty() ? "" : " ") + t.text + "@" + std::to_string(t.pos);
            Ptr p = Parser('c').parseExpression(line);
            std::cout << ",\"tokens\":" << quote(toks) << ",\"tree\":" << quote(tree(p)) << ",\"str\":" << quote(p->str()) << "}";
        } catch (const InputError& e) {
            std::cout << ",\"error\":" << quote(e.what()) << "}";
        }
    }
    std::cout << "\n]\n";
}
