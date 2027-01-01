#!/bin/sh
# mix.sh music.wav voice.wav film.mp4 out.mp4: the voice in front, and the music steps back while it speaks
set -e
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
ffmpeg -nostdin -v error -y -i "$1" -i "$2" -filter_complex "
[1]aresample=48000,pan=stereo|c0=c0|c1=c0,highpass=f=85,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3600:t=q:w=1:g=2,highshelf=f=9000:g=2,acompressor=threshold=-22dB:ratio=3:attack=6:release=120:makeup=4dB,asplit=3[v][k][r];
[r]aecho=0.8:0.5:31|47|73:0.16|0.11|0.07,highpass=f=300,lowpass=f=6000,volume=-15dB[room];
[0]volume=-4dB,equalizer=f=2200:t=q:w=0.8:g=-2[m];[m][k]sidechaincompress=threshold=0.02:ratio=6:attack=60:release=700:knee=6[d];
[v]alimiter=limit=0.5:level=false:attack=3:release=60,volume=${VOICE:-5}dB[w];[d][w][room]amix=inputs=3:normalize=0:duration=first" -c:a pcm_f32le "$T/a.wav"
I=$(ffmpeg -nostdin -hide_banner -nostats -i "$T/a.wav" -af ebur128 -f null - 2>&1 | awk '/I:/{i=$2} END{printf "%.2f", -14-i}')
ffmpeg -nostdin -v error -y -i "$3" -i "$T/a.wav" -map 0:v -map 1:a -c:v copy -af "volume=${I}dB,alimiter=limit=0.66:level=false:attack=5:release=90" -ar 48000 -c:a aac -b:a 192k -movflags +faststart "$4"
