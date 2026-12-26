// Draws icon.svg at every size macOS wants
import Cocoa
let a = CommandLine.arguments, svg = NSImage(contentsOfFile: a[1])!
for s in [16, 32, 128, 256, 512] { for k in [1, 2] {
  let n = s * k, r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
  svg.draw(in: NSRect(x: 0, y: 0, width: n, height: n)); NSGraphicsContext.restoreGraphicsState()
  try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(a[2])/icon_\(s)x\(s)\(k == 2 ? "@2x" : "").png"))
} }
