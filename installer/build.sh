#!/usr/bin/env bash
# Makes the installer for Windows on any system with Go and NSIS (`makensis`):
#   installer/build.sh v1.2.3
# It is build/Dockyard-Setup.exe then. It is for x64, which Windows on ARM runs too.
set -euo pipefail
cd "$(dirname "$0")/.."
version="${1:?which version, such as v1.2.3}"
number="$(sed -E 's/^v?([0-9]+\.[0-9]+\.[0-9]+).*/\1/' <<< "$version")"
[[ "$number" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || number=0.0.0

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
flags="-s -w -X github.com/MayR-Labs/dockyard-go/cmd.Version=$version"
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "$flags" -o "$work/dockyard.exe" ./cmd/dockyard
CGO_ENABLED=0 go build -trimpath -ldflags "$flags" -o "$work/pack" ./cmd/dockyard
"$work/pack" pack --os windows --arch amd64 "$work/app"

mkdir -p build
cd installer
makensis -V2 -WX "-DVERSION=$version" "-DNUMBER=$number" "-DFROM=$work" "-DOUT=../build/Dockyard-Setup.exe" dockyard.nsi
ls -l ../build/Dockyard-Setup.exe
