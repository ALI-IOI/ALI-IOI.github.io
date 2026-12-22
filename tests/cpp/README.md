# What the C++ says

The two small programs here run the projects' own C++ and print what it did; the JavaScript copies on the site must do the same.
The committed fixtures were printed on 2026-12-22 from `CAFETERIA-PRE-ORDER-SYSTEM` at `5d377b9` and `INFINITE-APPROXIMATION` at `589e88a`.

To print them again, with g++ and the two repositories checked out at those commits:

```bash
g++ -std=c++17 -I <cafeteria>/src cafeteria_trace.cpp <cafeteria>/src/core/*.cpp <cafeteria>/src/ds/*.cpp <cafeteria>/src/auth/validation.cpp -o cafeteria_trace
./cafeteria_trace ../fixtures/cafeteria-script.txt > ../fixtures/cafeteria-trace.json

g++ -std=c++17 -I <approximation>/src parse_trace.cpp <approximation>/src/*.cpp -o parse_trace
./parse_trace ../fixtures/expressions.txt > ../fixtures/expressions.json
```
