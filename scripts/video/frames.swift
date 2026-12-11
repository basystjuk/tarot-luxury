// Frames from a screen recording, for checking that pinned things stand still while
// the page scrolls (DESIGN_SYSTEM «Закріплене при прокрутці», W42). No ffmpeg needed.
//   xcrun swift scripts/video/frames.swift <video> <out-dir> [step=0.0333] [from=0] [to=end]
// Writes <out-dir>/f0000_0.00.jpg … at 400 px wide (about 1 px = 1 pt on an iPhone).
import AVFoundation
import AppKit

let a = CommandLine.arguments
guard a.count >= 3 else { print("usage: frames.swift <video> <out-dir> [step] [from] [to]"); exit(1) }
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let out = a[2]
let step = a.count > 3 ? Double(a[3])! : 1.0 / 30
let duration = CMTimeGetSeconds(asset.duration)
var t = a.count > 4 ? Double(a[4])! : 0
let end = min(duration, a.count > 5 ? Double(a[5])! : duration)
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 400, height: 2000)
gen.requestedTimeToleranceBefore = .zero
gen.requestedTimeToleranceAfter = .zero
var i = 0
while t < end {
  if let cg = try? gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil),
     let jpg = NSBitmapImageRep(cgImage: cg).representation(using: .jpeg, properties: [.compressionFactor: 0.8]) {
    try? jpg.write(to: URL(fileURLWithPath: String(format: "%@/f%04d_%.2f.jpg", out, i, t)))
  }
  t += step; i += 1
}
print(String(format: "%d frames, %.2f s", i, duration))
