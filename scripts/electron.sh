#!/usr/bin/env bash
# Moves Dockyard to another Electron: scripts/electron.sh 45.9.0
# It changes the version and the checksums in the code, and the types in app/.
set -euo pipefail
cd "$(dirname "$0")/.."
new=${1:?Which version? For example 45.9.0}
[[ $new =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Not a version: $new" >&2; exit 1; }
file=internal/electron/electron.go
old=$(sed -n 's/^const Version = "\(.*\)"$/\1/p' "$file")
list=$(curl -fsSL "https://github.com/electron/electron/releases/download/v$new/SHASUMS256.txt")
for t in darwin-arm64 darwin-x64 linux-arm64 linux-x64 win32-arm64 win32-x64; do
  sum=$(awk -v f="*electron-v$new-$t.zip" '$2 == f { print $1 }' <<<"$list")
  [[ $sum =~ ^[0-9a-f]{64}$ ]] || { echo "No checksum for $t" >&2; exit 1; }
  perl -pi -e "s/(\"$t\":\\s+\")[0-9a-f]{64}/\${1}$sum/" "$file"
done
perl -pi -e "s/\\Q$old\\E/$new/g" "$file"
(cd app && npm install --save-dev --save-exact --ignore-scripts --no-audit --no-fund "electron@$new")
gofmt -l "$file"
echo "Electron $old -> $new. Now: go generate ./app, go test ./..., and app/test/e2e.mjs with the made app"
