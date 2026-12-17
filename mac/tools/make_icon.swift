// Placeholder app icon: a rounded "park" tile (sky, sun, hill, tree). Replace with real art later
// by dropping a 1024x1024 PNG at mac/Resources/AppIcon.png (build.sh prefers it over this).
//
//   swift make_icon.swift <out.png>
import AppKit

let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "AppIcon.png"
let S = 1024
guard let ctx = CGContext(data: nil, width: S, height: S, bitsPerComponent: 8, bytesPerRow: 0,
                          space: CGColorSpace(name: CGColorSpace.sRGB)!,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { exit(1) }

func rgb(_ hex: UInt32) -> CGColor {
    CGColor(srgbRed: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
            blue: CGFloat(hex & 0xff) / 255, alpha: 1)
}

// macOS icon grid: 824pt tile centred in 1024 with ~185pt corner radius.
let tile = CGRect(x: 100, y: 100, width: 824, height: 824)
let tilePath = CGPath(roundedRect: tile, cornerWidth: 185, cornerHeight: 185, transform: nil)
ctx.saveGState()
ctx.setShadow(offset: CGSize(width: 0, height: -12), blur: 28, color: CGColor(gray: 0, alpha: 0.35))
ctx.addPath(tilePath); ctx.setFillColor(rgb(0x7ec8f0)); ctx.fillPath()
ctx.restoreGState()

ctx.saveGState()
ctx.addPath(tilePath); ctx.clip()
// sky
let sky = CGGradient(colorsSpace: nil, colors: [rgb(0x9fdcff), rgb(0x5fb2ea)] as CFArray, locations: [0, 1])!
ctx.drawLinearGradient(sky, start: CGPoint(x: 0, y: 924), end: CGPoint(x: 0, y: 400), options: [])
// sun
ctx.setFillColor(rgb(0xffe27a)); ctx.fillEllipse(in: CGRect(x: 640, y: 660, width: 170, height: 170))
// back hill + front hill
ctx.setFillColor(rgb(0x6cc46a)); ctx.fillEllipse(in: CGRect(x: -200, y: -260, width: 1000, height: 760))
ctx.setFillColor(rgb(0x48a54e)); ctx.fillEllipse(in: CGRect(x: 300, y: -380, width: 1100, height: 800))
// tree
ctx.setFillColor(rgb(0x7a5230)); ctx.fill(CGRect(x: 318, y: 360, width: 56, height: 170))
ctx.setFillColor(rgb(0x2f8a3e))
ctx.fillEllipse(in: CGRect(x: 220, y: 470, width: 250, height: 230))
ctx.fillEllipse(in: CGRect(x: 270, y: 580, width: 160, height: 150))
// path
ctx.setFillColor(rgb(0xe8d3a0))
ctx.move(to: CGPoint(x: 560, y: 100)); ctx.addLine(to: CGPoint(x: 760, y: 100))
ctx.addLine(to: CGPoint(x: 640, y: 330)); ctx.addLine(to: CGPoint(x: 610, y: 330)); ctx.closePath(); ctx.fillPath()
ctx.restoreGState()

let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
