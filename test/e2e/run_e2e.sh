#!/bin/sh
# Browser end-to-end tests against a running server: BASE=http://localhost:8095 sh test/e2e/run_e2e.sh
cd "$(dirname "$0")"
[ -n "$NODE_PATH" ] || export NODE_PATH="$(npm root -g)"
for t in onboarding_e2e creator_e2e online_e2e voice_e2e v7_e2e v8_e2e v9_e2e v10_e2e; do
  printf "%-16s %s\n" "$t" "$(timeout 240 node $t.js 2>&1 | tail -1)"
done
