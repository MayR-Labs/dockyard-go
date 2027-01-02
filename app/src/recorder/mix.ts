// What goes into the film: the picture with the camera in it, and the sounds together. The picture is drawn here
// and not on the screen, so that the camera can be moved, hidden and shown again while it records.

import { bubble, extOf, type Ext, FILMS, fitted, type How, SILENT, VOICES } from '../shared/recorder.ts';
import { bridge } from './bridge.ts';

const RATE = 30;
const film = async (s: MediaStream): Promise<HTMLVideoElement> => { const v = document.createElement('video'); v.muted = true; v.srcObject = new MediaStream(s.getVideoTracks()); await v.play(); return v; };
const end = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());
/** One sound: how loud it goes in, and how loud it is */
interface Sound { stream: MediaStream; gain: GainNode; meter: AnalyserNode; most: number }

export class Mix {
  readonly canvas = document.createElement('canvas');
  readonly #g = this.canvas.getContext('2d', { alpha: false })!;
  #how: How;
  shown = true;
  #picture: { stream: MediaStream; video: HTMLVideoElement } | null = null;
  #camera: { stream: MediaStream; video: HTMLVideoElement } | null = null;
  #timer = 0;
  #audio: AudioContext | null = null;
  #sum: MediaStreamAudioDestinationNode | null = null;
  #sounds: { voice: Sound | null; sound: Sound | null } = { voice: null, sound: null };
  #rec: MediaRecorder | null = null;
  /** The size is settled while it records: the window of an app may become another one meanwhile */
  #fixed = false;
  /** The page was closed, or somebody stopped it in the menu of the system */
  ended: () => void = () => {};

  constructor(how: How) { this.#how = how; }
  set how(x: How) { this.#how = x; }
  get seen(): boolean { return this.#picture !== null; }
  get filmed(): boolean { return this.#camera !== null; }
  get heard(): { voice: boolean; sound: boolean } { return { voice: this.#sounds.voice !== null, sound: this.#sounds.sound !== null }; }

  // ---------- what comes in ----------

  async picture(sound: boolean): Promise<void> {
    const max = fitted(7680, 4800, this.#how.sharp);
    const long = Math.max(max.w, max.h);
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: RATE, width: { max: long }, height: { max: long } }, audio: sound ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false });
    this.noPicture();
    const video = await film(stream);
    this.#picture = { stream, video };
    stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (this.#picture?.stream === stream) this.ended(); });
    if (stream.getAudioTracks().length) this.#sounds.sound = this.#hear(stream);
    this.#draw();
    clearInterval(this.#timer);
    this.#timer = window.setInterval(() => this.#draw(), 1000 / RATE);
  }
  noPicture(): void { end(this.#picture?.stream ?? null); this.#picture = null; clearInterval(this.#timer); this.#quiet('sound'); }

  async camera(id: string): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, ...(id ? { deviceId: { ideal: id } } : {}) } });
    this.noCamera();
    this.#camera = { stream, video: await film(stream) };
  }
  noCamera(): void { end(this.#camera?.stream ?? null); this.#camera = null; }

  async voice(id: string): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id ? { deviceId: { ideal: id } } : {}) } });
    this.#quiet('voice');
    this.#sounds.voice = this.#hear(stream);
  }
  noVoice(): void { this.#quiet('voice'); }

  #hear(stream: MediaStream): Sound {
    const a = this.#audio ??= new AudioContext();
    this.#sum ??= a.createMediaStreamDestination();
    const [gain, meter] = [a.createGain(), a.createAnalyser()];
    meter.fftSize = 1024;
    a.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(meter).connect(gain).connect(this.#sum);
    void a.resume();
    return { stream, gain, meter, most: 0 };
  }
  #quiet(which: 'voice' | 'sound'): void {
    const s = this.#sounds[which];
    if (!s) return;
    s.gain.disconnect();
    // The sound of a page comes with its picture, and ends with it
    if (which === 'voice') end(s.stream);
    this.#sounds[which] = null;
  }
  mute(which: 'voice' | 'sound', on: boolean): void { const s = this.#sounds[which]; if (s && this.#audio) s.gain.gain.setTargetAtTime(on ? 0 : 1, this.#audio.currentTime, 0.02); }
  /** How loud it is now, from 0 to 1 */
  level(which: 'voice' | 'sound'): number {
    const s = this.#sounds[which];
    if (!s) return 0;
    const all = new Float32Array(s.meter.fftSize);
    s.meter.getFloatTimeDomainData(all);
    const most = all.reduce((n, x) => Math.max(n, Math.abs(x)), 0);
    s.most = Math.max(s.most, most);
    return Math.min(1, most);
  }
  /** Nothing at all has come from there */
  silent(which: 'voice' | 'sound'): boolean { const s = this.#sounds[which]; return Boolean(s && s.most < SILENT); }

  // ---------- the picture ----------

  #draw(): void {
    const v = this.#picture?.video;
    if (!v?.videoWidth) return;
    const c = this.canvas;
    if (!this.#fixed) { const { w, h } = fitted(v.videoWidth, v.videoHeight, this.#how.sharp); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
    const g = this.#g;
    const k = Math.min(c.width / v.videoWidth, c.height / v.videoHeight);
    const [w, h] = [v.videoWidth * k, v.videoHeight * k];
    if (c.width - w > 2 || c.height - h > 2) { g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(v, (c.width - w) / 2, (c.height - h) / 2, w, h);
    const f = this.#camera?.video;
    if (!this.shown || !f?.videoWidth) return;
    const b = bubble(c.width, c.height, this.#how);
    g.save();
    g.beginPath();
    g.roundRect(b.x, b.y, b.w, b.h, b.r);
    g.clip();
    // The middle of what the camera sees
    const d = Math.min(f.videoWidth, f.videoHeight);
    if (this.#how.mirror) { g.translate(2 * b.x + b.w, 0); g.scale(-1, 1); }
    g.drawImage(f, (f.videoWidth - d) / 2, (f.videoHeight - d) / 2, d, d, b.x, b.y, b.w, b.h);
    g.restore();
  }

  // ---------- the film ----------

  /** Starts, and says what it is called. Every second of it is in the file at once. `bad` hears when it can't go on */
  async start(bad: (why: string) => void): Promise<string> {
    const tracks = [...(this.#picture ? this.canvas.captureStream(RATE).getVideoTracks() : []), ...(this.#sounds.voice || this.#sounds.sound ? this.#sum!.stream.getAudioTracks() : [])];
    if (!tracks.length) throw new Error('There is nothing to record');
    for (const s of [this.#sounds.voice, this.#sounds.sound]) if (s) s.most = 0;
    this.#fixed = true;
    const types = (this.#picture ? FILMS : VOICES).filter((t) => MediaRecorder.isTypeSupported(t));
    for (const type of types) {
      const id = await this.#try(new MediaStream(tracks), type, bad).catch((e: unknown) => { console.error(type, e); return null; });
      if (id) return id;
    }
    this.#fixed = false;
    throw new Error('This computer can’t make a film');
  }
  #writing: Promise<unknown> = Promise.resolve();
  /** What a computer says that it can, and what it can, are two things. So the first piece has to come. An MP4 reaches the disk only up to a full picture, so there is one each second */
  async #try(all: MediaStream, type: string, bad: (why: string) => void): Promise<string> {
    const id = await bridge.start(extOf(type) as Ext);
    const pixels = this.canvas.width * this.canvas.height;
    const rec = new MediaRecorder(all, { mimeType: type, audioBitsPerSecond: 160_000, ...(this.#picture ? { videoBitsPerSecond: Math.round(Math.min(9e6, Math.max(2.5e6, pixels * 3.6))), videoKeyFrameIntervalDuration: 1000 } : {}) } as MediaRecorderOptions);
    let broken = false;
    return new Promise<string>((ok, no) => {
      let came = false;
      const wrong = (why: string) => { if (broken) return; broken = true; if (came) bad(why); else { no(new Error(why)); void bridge.end().then(() => bridge.drop(id)); } if (rec.state !== 'inactive') rec.stop(); };
      rec.ondataavailable = (e) => {
        if (!e.data.size || broken) return;
        this.#writing = this.#writing.then(async () => {
          const said = await bridge.piece(new Uint8Array(await e.data.arrayBuffer()));
          if (said) return wrong(said);
          if (!came) { came = true; ok(id); }
        });
      };
      rec.onerror = (e) => wrong((e as ErrorEvent).error?.message ?? 'The film broke off');
      this.#rec = rec;
      rec.start(1000);
      setTimeout(() => { if (!came) wrong('Nothing came'); }, 8000);
    });
  }
  pause(): void { if (this.#rec?.state === 'recording') this.#rec.pause(); }
  go(): void { if (this.#rec?.state === 'paused') this.#rec.resume(); }
  async stop(): Promise<void> {
    const r = this.#rec;
    this.#rec = null;
    if (r && r.state !== 'inactive') { const done = new Promise((f) => r.addEventListener('stop', f, { once: true })); r.stop(); await done; }
    await this.#writing;
    await bridge.end();
    this.#fixed = false;
  }
  /** Camera, microphone and picture are let go, and their lights go out */
  rest(): void { this.noPicture(); this.noCamera(); this.noVoice(); }
}
