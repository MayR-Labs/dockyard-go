#!/bin/sh
# Plays the piece again and writes music.m4a. Only on a Mac with Logic Pro or its sounds: the Steinway, strings and horns are theirs.
# notes.json has the notes: [start, length, key, strength], in seconds
set -e
cd "$(dirname "$0")"; HERE=$PWD; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; L="/Library/Application Support/Logic/Sampler Instruments"
[ -f "$L/01 Acoustic Pianos/Steinway Piano 2.exs" ] || { echo "The Logic instruments are not on this computer. music.m4a stays as it is."; exit 1; }
swiftc -O play.swift -o "$T/play"; swiftc -O hall.swift -o "$T/hall"; cp notes.json piano.mjs mix.sh "$T"; cd "$T"
node --max-old-space-size=900 piano.mjs & p1=$!
./play "$L/09 Orchestral/09 Strings/String Ensemble.exs" notes.json strings strings.wav 40 & p2=$!
./play "$L/09 Orchestral/09 Strings/String Ensemble.exs" notes.json bass bass.wav 30 & p3=$!
./play "$L/09 Orchestral/02 Brass/French Horns Legato.exs" notes.json horn horn.wav 45 & p4=$!
wait $p1; wait $p2; wait $p3; wait $p4
ffmpeg -nostdin -v error -y -i piano.wav -af volume=0.2 -c:a pcm_f32le p2.wav; ffmpeg -nostdin -v error -y -i small.wav -af volume=0.5 -c:a pcm_f32le s2.wav; ./hall p2.wav piano-h.wav 27; ./hall s2.wav small-h.wav 30
sh mix.sh
ffmpeg -nostdin -v error -y -i music.wav -c:a aac -b:a 320k "$HERE/music.m4a"; echo "music/music.m4a is new"
