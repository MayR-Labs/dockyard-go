// play part.exs notes.json part out.wav wet: one instrument of the piece, in a hall
import AVFoundation
let a = CommandLine.arguments, rate = 48000.0
struct N { let t: Double, on: Bool, m: UInt8, v: UInt8 }
let all = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[2]))) as! [String: [[Double]]]
var ev: [N] = []; for n in all[a[3]]! { ev.append(N(t: n[0], on: true, m: UInt8(n[2]), v: UInt8(n[3]))); ev.append(N(t: n[0] + n[1], on: false, m: UInt8(n[2]), v: 0)) }
ev.sort { $0.t == $1.t ? (!$0.on && $1.on) : $0.t < $1.t }
let e = AVAudioEngine(), s = AVAudioUnitSampler(), r = AVAudioUnitReverb(); e.attach(s); e.attach(r)
let f = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
e.connect(s, to: r, format: f); e.connect(r, to: e.mainMixerNode, format: f); r.loadFactoryPreset(.largeHall2); r.wetDryMix = Float(a[5])!
try e.enableManualRenderingMode(.offline, format: f, maximumFrameCount: 256); try e.start(); try s.loadInstrument(at: URL(fileURLWithPath: a[1]))
if a[3] == "piano" { s.sendController(64, withValue: 0, onChannel: 0) }
let out = try AVAudioFile(forWriting: URL(fileURLWithPath: a[4]), settings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: rate, AVNumberOfChannelsKey: 2, AVLinearPCMBitDepthKey: 24, AVLinearPCMIsFloatKey: false], commonFormat: .pcmFormatFloat32, interleaved: false)
let b = AVAudioPCMBuffer(pcmFormat: e.manualRenderingFormat, frameCapacity: 256)!; var i = 0, at = 0.0
while at < 68 { while i < ev.count && ev[i].t <= at { ev[i].on ? s.startNote(ev[i].m, withVelocity: ev[i].v, onChannel: 0) : s.stopNote(ev[i].m, onChannel: 0); i += 1 }
  if try e.renderOffline(256, to: b) == .success { try out.write(from: b) }; at += 256 / rate }
