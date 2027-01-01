#!/usr/bin/env bash
# Installs the Dockyard of this folder as "Dockyard Dev", beside the real one. Used by the Makefile.
#   scripts/dev.sh install | remove
# It has an app, a command, an icon and data of its own, so the real Dockyard is never touched.
set -euo pipefail
cd "$(dirname "$0")/.."
bin="${DOCKYARD_DEV_BIN:-$(go env GOBIN)}"
bin="${bin:-$(go env GOPATH)/bin}"
own="$bin/dockyard-dev"

case "${1:-install}" in
  install)
    [[ -d app/node_modules/esbuild ]] || (cd app && npm ci --no-audit --no-fund)
    echo "Building the app from this folder"
    (cd app && npm run build --silent)
    version="$(git describe --tags --match 'v*' --dirty 2>/dev/null || echo v0.0.0)"
    mkdir -p "$bin"
    go build -tags dev -ldflags "-X github.com/MayR-Labs/dockyard-go/cmd.Version=$version" -o "$own" ./cmd/dockyard
    "$own" update
    "$own" # opens it
    echo
    echo "Dockyard Dev is open, with data of its own. Your Dockyard stays as it is."
    echo "  Open it again      dockyard-dev"
    echo "  After a change     quit it, then: make dockyard-dev"
    echo "  Take it away       make dockyard-dev:remove"
    [[ ":$PATH:" == *":$bin:"* ]] || echo "The command is at $own, and that folder isn't in your PATH."
    ;;
  remove)
    [[ -x "$own" ]] || { echo "There is no Dockyard Dev."; exit 0; }
    "$own" remove --data # asks first
    rm -f -- "$own"
    ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
