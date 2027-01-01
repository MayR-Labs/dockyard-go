#!/usr/bin/env bash
# Makes the icons of every system from the drawings in docs/assets. Needs a Mac.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/icon.iconset"
cat > "$work/draw.js" <<'JS'
ObjC.import('AppKit')
function run([from, ...wanted]) {
  const picture = $.NSImage.alloc.initWithContentsOfFile(from)
  for (let i = 0; i < wanted.length; i += 2) {
    const [to, size] = [wanted[i], +wanted[i + 1]]
    const bits = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, size, size, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0)
    $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(bits))
    picture.drawInRect($.NSMakeRect(0, 0, size, size))
    bits.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $()).writeToFileAtomically(to, true)
  }
}
JS
draw() { osascript -l JavaScript "$work/draw.js" "$@"; }

# macOS has a margin around the shape. 1024 pixels would double the size of the
# file, and only a full-screen preview shows them.
set --
for s in 16 32 128 256 512; do
  set -- "$@" "$work/icon.iconset/icon_${s}x${s}.png" "$s"
  [ "$s" = 512 ] || set -- "$@" "$work/icon.iconset/icon_${s}x${s}@2x.png" "$((s * 2))"
done
draw "$PWD/docs/assets/icon.svg" "$@"
iconutil -c icns -o internal/desktop/icon.icns "$work/icon.iconset"

# The one for trying things out is orange
sed -e 's/#186a94/#d9762b/' -e 's/#0d4766/#9a3f12/' docs/assets/icon.svg > "$work/dev.svg"
draw "$work/dev.svg" "$@"
iconutil -c icns -o internal/desktop/icon-dev.icns "$work/icon.iconset"

# The others fill the square
draw "$PWD/docs/assets/logo.svg" "$work/16.png" 16 "$work/32.png" 32 "$work/48.png" 48 "$work/256.png" 256 "$PWD/docs/assets/logo-512.png" 512
cp "$work/256.png" app/assets/icon.png
echo '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#ffd91c" stroke="#1a1d1f" stroke-width="3"/></svg>' > "$work/badge.svg"
draw "$work/badge.svg" "$PWD/app/assets/badge.png" 32
# For the menu bar of a Mac, which looks only at the shape
draw "$PWD/docs/assets/mark.svg" "$PWD/app/assets/trayTemplate.png" 18 "$PWD/app/assets/trayTemplate@2x.png" 36

# An ICO is a list of pictures with a few bytes about each
python3 -I - "$work" internal/desktop/icon.ico <<'PY'
import struct, sys
sizes = [16, 32, 48, 256]
data = [open(f'{sys.argv[1]}/{s}.png', 'rb').read() for s in sizes]
at, head, body = 6 + 16 * len(sizes), struct.pack('<HHH', 0, 1, len(sizes)), b''
for s, d in zip(sizes, data):
    head += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(d), at + len(body))
    body += d
open(sys.argv[2], 'wb').write(head + body)
PY
ls -l internal/desktop/icon.* app/assets
