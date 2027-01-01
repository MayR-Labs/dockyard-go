#!/bin/sh
# Makes the videos and the slides of brags/. How, and what it needs: README.md
#   sh brags/make.sh blue-hour            the film and its small copy for WhatsApp
#   sh brags/make.sh blue-hour-voiceover  the same film, with the voice
#   sh brags/make.sh first-draft          the first try
#   sh brags/make.sh slides               the slides of blue-hour
#   sh brags/make.sh all
set -e
cd "$(dirname "$0")"; B=$PWD; OUT=${OUT:-$B}
die() { echo "$1" >&2; exit 1; }
need() { command -v "$1" >/dev/null || die "$1 is missing. $2"; }
need node "Install Node 22 or newer: https://nodejs.org"; need ffmpeg "On a Mac: brew install ffmpeg"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || die "Node 22 or newer is needed."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; chrome() { [ -x "$CHROME" ] || die "Google Chrome is missing."; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; trap 'exit 1' INT TERM
BT709="-pix_fmt yuv420p -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709"

small() { ffmpeg -nostdin -v error -y -i "$1" -vf "hqdn3d=1.2:1.2:3:3,scale=720:-2:flags=lanczos" -c:v libx264 -preset medium -b:v 1650k -maxrate 2600k -bufsize 4M $BT709 -c:a aac -b:a 128k -movflags +faststart "$2"; echo "$2"; }

film() {
  chrome; mkdir -p "$OUT/blue-hour"; echo "Filming, in two halves at the same time. Leave the computer be for a while."
  node blue-hour/film/render.mjs 0 945 "$T/1.mp4" & a=$!; node blue-hour/film/render.mjs 945 1890 "$T/2.mp4" & b=$!; wait $a; wait $b
  ffmpeg -nostdin -v error -y -i "$T/1.mp4" -i "$T/2.mp4" -i blue-hour/music/music.m4a -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0[v]" -map "[v]" -map 2:a -t 63 -c:v libx264 -preset medium -crf 20 -maxrate 10M -bufsize 20M -profile:v high $BT709 -c:a aac -b:a 192k -movflags +faststart "$T/film.mp4"
  mv "$T/film.mp4" "$OUT/blue-hour/dockyard.mp4"; echo "$OUT/blue-hour/dockyard.mp4"; small "$OUT/blue-hour/dockyard.mp4" "$OUT/blue-hour/dockyard-whatsapp.mp4"
}

slides() { chrome; mkdir -p "$OUT/blue-hour/slides"; node blue-hour/film/slides.mjs "$OUT/blue-hour/slides"; cp "$OUT/blue-hour/slides/01-hi.png" "$OUT/blue-hour/cover.png"; echo "$OUT/blue-hour/slides"; }

voice() {
  PY=${KOKORO_PYTHON:-$HOME/.cache/hyperframes-kokoro-venv/bin/python}
  "$PY" -c "import kokoro_onnx, soundfile" 2>/dev/null || die "Kokoro is missing. brags/README.md says how to set it up."
  [ -f "$OUT/blue-hour/dockyard.mp4" ] || film; mkdir -p "$OUT/blue-hour-voiceover"
  "$PY" blue-hour-voiceover/voice.py "${VOICES:-af_heart:0.5,af_sarah:0.5}" "$T/voice.wav"
  sh blue-hour-voiceover/mix.sh blue-hour/music/music.m4a "$T/voice.wav" "$OUT/blue-hour/dockyard.mp4" "$T/voiced.mp4"; mv "$T/voiced.mp4" "$OUT/blue-hour-voiceover/dockyard.mp4"; echo "$OUT/blue-hour-voiceover/dockyard.mp4"; small "$OUT/blue-hour-voiceover/dockyard.mp4" "$OUT/blue-hour-voiceover/dockyard-whatsapp.mp4"
}

first() {
  chrome; D="$OUT/first-draft"; mkdir -p "$D"; [ "$D" = "$B/first-draft" ] || cp -R first-draft/composition first-draft/*.mjs first-draft/shoot.sh "$D/"
  cd "$D"; node music.mjs; ffmpeg -nostdin -v error -y -i composition/assets/music/calm.wav -b:a 192k composition/assets/music/calm.mp3; rm composition/assets/music/calm.wav; node build.mjs; node slides.mjs; sh shoot.sh; rm -f slides.html
  (cd composition && npx --yes hyperframes@0.10.85 render --quality delivery --output ../brag.mp4); ffmpeg -nostdin -v error -y -i brag.mp4 -frames:v 1 -q:v 2 brag.jpg; echo "$D/brag.mp4"; cd "$B"
}

case "${1:-}" in
  blue-hour) film ;; blue-hour-voiceover) voice ;; first-draft) first ;; slides) slides ;; all) film; slides; voice; first ;;
  *) sed -n '2,7p' "$B/make.sh" | sed 's/^# *//'; exit 1 ;;
esac
