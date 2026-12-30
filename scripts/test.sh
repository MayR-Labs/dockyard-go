#!/usr/bin/env bash
# Opens Dockyard from this folder beside your own, with other data. Used by the Makefile.
#   scripts/test.sh open [name] | fresh [name] | unique | list | clean
# With DRY=1, fresh and clean only say what they would delete.
set -euo pipefail
cd "$(dirname "$0")/../app"
root="${DOCKYARD_TEST_ROOT:-$HOME}"
[[ "$root" == /?* ]] || { echo "There is no home folder to put it in." >&2; exit 1; }

folder() {
  [[ "${1:-}" =~ ^[A-Za-z0-9-]*$ ]] || { echo "A name has only letters, numbers and hyphens." >&2; exit 1; }
  echo "$root/dockyard-test${1:+-$1}"
}
size() { du -sh "$1" | cut -f1 | tr -d ' '; }

# Only what a Dockyard left behind is ever deleted, by its name and by what is in it, and never what a link leads to
ours() {
  [[ "$(basename "$1")" =~ ^dockyard-test(-[A-Za-z0-9-]+)?$ && -d "$1" && ! -L "$1" ]] || return 1
  [[ -f "$1/dockyard.json" || -f "$1/Local State" || -z "$(ls -A "$1")" ]]
}

# The one that is open with this data, if any. Its lock is a link that says "computer-number"
pid_of() {
  local pid
  pid="$(readlink "$1/SingletonLock" 2>/dev/null | sed 's/.*-//')" || true
  if [[ -n "$pid" ]] && ps -o command= -p "$pid" 2>/dev/null | grep -qi electron; then echo "$pid"; fi
}
quit() {
  local pid
  pid="$(pid_of "$1")"
  [[ -n "$pid" ]] || return 0
  echo "Closing the one that is open with $1"
  kill "$pid"
  for _ in $(seq 50); do kill -0 "$pid" 2>/dev/null || return 0; sleep 0.2; done
  echo "It doesn't close. Quit it by hand, then try again." >&2
  exit 1
}
wipe() {
  [[ -e "$1" || -L "$1" ]] || return 0
  ours "$1" || { echo "Left alone, because it isn't the data of a Dockyard: $1" >&2; return 1; }
  if [[ -n "${DRY:-}" ]]; then echo "Would delete $1 ($(size "$1"))"; return 0; fi
  quit "$1"
  echo "Deleting $1 ($(size "$1"))"
  rm -rf -- "${1:?}"
}
every() {
  local d
  for d in "$root/dockyard-test" "$root"/dockyard-test-*; do if [[ -d "$d" ]]; then echo "$d"; fi; done
}
open() {
  [[ -d node_modules/esbuild ]] || npm ci --no-audit --no-fund
  [[ -d node_modules/electron/dist ]] || node node_modules/electron/install.js
  echo "Dockyard with the data in $1"
  mkdir -p "$1"
  DOCKYARD_HOME="$1" npm start --silent
}
ulid() {
  node -e 'const a = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; let t = Date.now(), s = ""; for (let i = 0; i < 10; i++) { s = a[t % 32] + s; t = Math.floor(t / 32); } for (const b of crypto.getRandomValues(new Uint8Array(16))) s += a[b % 32]; console.log(s)'
}

case "${1:-open}" in
  open)
    d="$(folder "${2:-}")"
    open "$d"
    ;;
  fresh)
    d="$(folder "${2:-}")"
    wipe "$d"
    if [[ -z "${DRY:-}" ]]; then open "$d"; fi
    ;;
  unique)
    d="$(folder "$(ulid)")"
    open "$d"
    ;;
  list)
    while read -r d; do
      if [[ -z "$d" ]]; then echo "There is no test data"; continue; fi
      if [[ -n "$(pid_of "$d")" ]]; then now="  open now"; else now=""; fi
      echo "$(size "$d")  $d$now"
    done <<< "$(every)"
    ;;
  clean)
    left=0
    while read -r d; do
      if [[ -n "$d" ]]; then wipe "$d" || left=1; fi
    done <<< "$(every)"
    if [[ $left = 0 ]]; then echo "Done"; else echo "Done, but for what was left alone"; fi
    ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
