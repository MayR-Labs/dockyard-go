#!/bin/sh
# Takes the pictures of the slides: sh shoot.sh, after node slides.mjs
cd "$(dirname "$0")" && T=$(mktemp -d) && mkdir -p slides
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$T/chrome" --allow-file-access-from-files --window-size=3240,5760 --virtual-time-budget=4000 --screenshot="$T/all.png" "file://$PWD/slides.html" 2>/dev/null
for i in 0 1 2 3 4 5 6 7 8; do ffmpeg -v error -y -i "$T/all.png" -vf "crop=1080:1920:$((i % 3 * 1080)):$((i / 3 * 1920))" "slides/$((i + 1)).png"; done
