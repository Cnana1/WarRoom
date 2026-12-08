#!/bin/sh
# runs every headless suite; prints one line per suite
cd "$(dirname "$0")"
for t in full_s5 full_s6 full_s7 full_s8 full_s9 full_s10 all2 all_full all2_full s18 s19 s20 s21 s22 s23 s24 s25 s26 s27 s30 s34 s36 s38 s39 s40 s41 s42 s44 s46 s47 s48 s49 s50 s51 s52 s54 s55 s57 s58 s59 s60 s61 s62 s63 s66 s67; do
  printf "%-10s %s\n" "$t" "$(timeout 600 node $t.js 2>&1 | tail -1)"
done
printf "%-10s %s\n" ws "$(node --disable-warning=ExperimentalWarning server_ws.js 2>&1 | tail -1)"
printf "%-10s %s\n" server "$(node --disable-warning=ExperimentalWarning server_api.js 2>&1 | tail -1)"
