// CI only: print where text appears in a screenshot, in points from the top.
import AppKit
import Vision
let path = CommandLine.arguments[1], scale = Double(CommandLine.arguments[2])!
let image = NSImage(contentsOfFile: path)!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let request = VNRecognizeTextRequest()
request.recognitionLanguages = ["ja-JP", "en-US"]
try VNImageRequestHandler(cgImage: image).perform([request])
let h = Double(image.height) / scale
print("screen \(Double(image.width) / scale)x\(h)")
for r in (request.results ?? []).sorted(by: { $0.boundingBox.maxY > $1.boundingBox.maxY }) {
  let b = r.boundingBox
  print("  y=\(Int((1 - b.maxY) * h))-\(Int((1 - b.minY) * h)) \(r.topCandidates(1).first?.string ?? "")")
}
