"""Reads lines.json with Kokoro and writes voice.wav, each line at its own moment in the film.

voice.py [voice] [out.wav]: a voice, or several mixed, as in af_heart:0.6,af_bella:0.4"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
HERE = Path(__file__).parent; CACHE = Path.home()/'.cache/hyperframes/tts'; SR = 24000; LIFT = 1.035  # a little higher and brighter than the voice is by itself
mix = sys.argv[1] if len(sys.argv) > 1 else 'af_heart:0.5,af_sarah:0.5'; out = sys.argv[2] if len(sys.argv) > 2 else str(HERE/'voice.wav')
k = Kokoro(str(CACHE/'models/kokoro-v1.0.onnx'), str(CACHE/'voices/voices-v1.0.bin'))
parts = [(p.split(':')+['1'])[:2] for p in mix.split(',')]; total = sum(float(w) for _, w in parts); style = sum(k.get_voice_style(v)*(float(w)/total) for v, w in parts).astype(np.float32); lang = 'en-gb' if mix[0] == 'b' else 'en-us'

def trim(x):
    e = np.sqrt(np.convolve(x**2, np.ones(240)/240, 'same')); on = np.where(e > .008)[0]; return x[max(0, on[0]-480):on[-1]+1900]
def pitch(x):
    o = []; n = 960; f = np.hanning(n)
    for i in range(0, len(x)-n, 240):
        w = x[i:i+n]
        if np.sqrt((w**2).mean()) < .03: continue
        a = np.fft.irfft(np.abs(np.fft.rfft((w-w.mean())*f, 4*n))**2)[:n]; j = 48+np.argmax(a[48:300])
        if a[j] > .6*a[0]: o.append(SR/j)
    p = 12*np.log2(np.array(o)/np.median(o)); return float(np.ptp(np.percentile(p[np.abs(p) < 9], [10, 90]))), float(np.median(o))
def read(text, room):
    """As it comes, and faster only when it would not fit, never past 1.3"""
    speed = 1.08
    for _ in range(4):
        x = trim(k.create(text, voice=style, speed=speed/LIFT, lang=lang)[0]); m = int(len(x)/LIFT); x = np.interp(np.arange(m)*LIFT, np.arange(len(x)), x); d = len(x)/SR
        if d <= room or speed >= 1.3: return x, d, speed
        speed = min(1.3, speed*d/room*1.02)

track = np.zeros(int(63*SR), np.float32); swings = []
for line in json.loads((HERE/'lines.json').read_text()):
    takes = [(*read(t, line['by']-line['at']), t) for t in line['say']]; takes = [t for t in takes if t[1] <= line['by']-line['at']] or takes
    x, d, speed, text = max(takes, key=lambda t: pitch(t[0])[0]); s, m = pitch(x); swings.append(s); a = int(line['at']*SR); x = x/np.sqrt((x[np.abs(x) > .02]**2).mean())*.12; track[a:a+len(x)] += x[:len(track)-a]
    print(f"{line['at']:5.2f}-{line['at']+d:5.2f} of {line['by']:5.2f}{'  TOO LONG' if line['at']+d > line['by'] else ''}  x{speed:.2f}  {s:4.1f} st {m:.0f} Hz  {text}", flush=True)
sf.write(out, track, SR); print(f'{mix}: mean swing {np.mean(swings):.1f} semitones')
