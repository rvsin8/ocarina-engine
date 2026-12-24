#!/bin/sh
# Rebuild the static site quickly and quietly.
cd "$(dirname "$0")/../../apps/web" && npx next build 2>&1 | grep -iE "error|failed|warn" -A12 | head -30; exit 0
