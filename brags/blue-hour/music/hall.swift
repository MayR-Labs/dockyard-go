// hall in.wav out.wav wet: plays a sound in a large hall
import AVFoundation
let a = CommandLine.arguments, f = try AVAudioFile(forReading: URL(fileURLWithPath: a[1])), e = AVAudioEngine(), p = AVAudioPlayerNode(), r = AVAudioUnitReverb(), m = f.processingFormat
e.attach(p); e.attach(r); e.connect(p, to: r, format: m); e.connect(r, to: e.mainMixerNode, format: m); r.loadFactoryPreset(.largeHall2); r.wetDryMix = Float(a[3])!
try e.enableManualRenderingMode(.offline, format: m, maximumFrameCount: 4096); try e.start(); p.scheduleFile(f, at: nil); p.play()
let o = try AVAudioFile(forWriting: URL(fileURLWithPath: a[2]), settings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: m.sampleRate, AVNumberOfChannelsKey: 2, AVLinearPCMBitDepthKey: 24], commonFormat: .pcmFormatFloat32, interleaved: false), b = AVAudioPCMBuffer(pcmFormat: e.manualRenderingFormat, frameCapacity: 4096)!; var n: Int64 = 0
while n < f.length { if try e.renderOffline(4096, to: b) == .success { try o.write(from: b) }; n += 4096 }
