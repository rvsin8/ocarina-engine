#!/usr/bin/env bash
# Clones the two read-only technical references at the revisions recorded in references/REFERENCES.lock.
# They live outside our Git history and are never bundled into the app.
set -euo pipefail
cd "$(dirname "$0")/../references"
fetch() { # url dir commit
  [ -d "$2" ] && { echo "$2 already present"; return; }
  git init -q "$2"; git -C "$2" remote add origin "$1"
  git -C "$2" fetch -q --depth 1 origin "$3"; git -C "$2" checkout -q FETCH_HEAD
  echo "$2 @ $(git -C "$2" rev-parse HEAD)"
}
fetch https://github.com/zeldaret/oot oot 9c488d1fc73b1706eeabaf6cda76798161ca1ede
fetch https://github.com/HarbourMasters/Shipwright shipwright 426b6115476505916ba7a707e68aee3f6489d20d
