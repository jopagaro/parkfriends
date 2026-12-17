// App icon from the game's own art: Shelly (the party leader's 16x21 overworld sprite, exported
// from the running game by webkit_snapshot.swift --icon) standing in the park, on a macOS-shaped
// rounded square. Flat colors from game/src/art/palette.js. The sprite is drawn with
// nearest-neighbour scaling at integer factors (24x at 1024, 12x at 512, 6x at 256, 3x at 128), so
// big sizes stay crisp pixel art; 64 and below are downsampled from the 1024 render.
import AppKit

enum GameIcon {
    // game/src/art/palette.js
    static let sky = rgb(0x9ad0f4)        // water3
    static let sun = rgb(0xf8d24a)        // menus.js LOGO_SUN.mid (title-screen sun)
    static let grass = rgb(0x74c25a)      // grass2
    static let grassHi = rgb(0x9bdc6e)    // grass3 (horizon band)
    static let grassLo = rgb(0x58a84a)    // grass1 (shadow)
    static let ink = rgb(0x2b1d3a)        // outline ink

    /// Unit (device pixels per sprite pixel) at the 1024 master size.
    static let masterUnit = 24

    static func rgb(_ hex: UInt32) -> CGColor {
        CGColor(srgbRed: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
                blue: CGFloat(hex & 0xff) / 255, alpha: 1)
    }

    /// Renders the icon at `size` px. Integer sprite scales use nearest neighbour; other sizes are
    /// downsampled from the 1024 master with high-quality filtering.
    static func render(size: Int, sprite: CGImage) -> CGImage? {
        let unitF = Double(masterUnit) * Double(size) / 1024
        if unitF < 3 || unitF != unitF.rounded() {
            guard let master = render(size: 1024, sprite: sprite) else { return nil }
            return resample(master, to: size)
        }
        let unit = CGFloat(unitF)
        let f = CGFloat(size) / 1024
        guard let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        // macOS icon grid: 824/1024 tile, ~185/1024 corner radius, soft drop shadow.
        let tile = CGRect(x: 100 * f, y: 100 * f, width: 824 * f, height: 824 * f)
        let path = CGPath(roundedRect: tile, cornerWidth: 185 * f, cornerHeight: 185 * f, transform: nil)
        ctx.saveGState()
        ctx.setShadow(offset: CGSize(width: 0, height: -10 * f), blur: 24 * f, color: CGColor(gray: 0, alpha: 0.35))
        ctx.addPath(path); ctx.setFillColor(sky); ctx.fillPath()
        ctx.restoreGState()

        ctx.saveGState()
        ctx.addPath(path); ctx.clip()
        ctx.interpolationQuality = .none
        // Everything below sits on the sprite-pixel grid (multiples of `unit`).
        let sw = CGFloat(sprite.width) * unit, sh = CGFloat(sprite.height) * unit
        let sx = ((CGFloat(size) - sw) / 2 / unit).rounded() * unit
        let feetY = (CGFloat(size) * 0.205 / unit).rounded() * unit           // sprite bottom edge
        let horizon = feetY + (CGFloat(sprite.height) * 0.42).rounded() * unit // grass line behind the body
        // sun (pixel disc), grass, horizon band
        pixelDisc(ctx, cx: CGFloat(size) * 0.74, cy: CGFloat(size) * 0.74, r: 3, unit: unit, color: sun)
        ctx.setFillColor(grass); ctx.fill(CGRect(x: 0, y: 0, width: CGFloat(size), height: horizon))
        ctx.setFillColor(grassHi); ctx.fill(CGRect(x: 0, y: horizon - unit, width: CGFloat(size), height: unit))
        // grass tufts (2-pixel "v"), pixel shadow under the feet
        for (tx, ty) in [(0.22, 0.30), (0.70, 0.34), (0.80, 0.22), (0.24, 0.17)] {
            let x = (CGFloat(size) * tx / unit).rounded() * unit, y = (CGFloat(size) * ty / unit).rounded() * unit
            ctx.setFillColor(grassHi)
            ctx.fill(CGRect(x: x, y: y, width: unit, height: unit))
            ctx.fill(CGRect(x: x + 2 * unit, y: y, width: unit, height: unit))
            ctx.fill(CGRect(x: x + unit, y: y - unit, width: unit, height: unit))
        }
        ctx.setFillColor(grassLo)
        let shadowRows: [(Int, Int)] = [(3, 10), (1, 14), (3, 10)]   // (inset, width) in sprite px
        for (i, row) in shadowRows.enumerated() {
            ctx.fill(CGRect(x: sx + CGFloat(row.0) * unit, y: feetY - CGFloat(i - 1) * unit - unit,
                            width: CGFloat(row.1) * unit, height: unit))
        }
        ctx.draw(sprite, in: CGRect(x: sx, y: feetY, width: sw, height: sh))
        ctx.restoreGState()
        return ctx.makeImage()
    }

    private static func pixelDisc(_ ctx: CGContext, cx: CGFloat, cy: CGFloat, r: Int, unit: CGFloat, color: CGColor) {
        ctx.setFillColor(color)
        let ox = (cx / unit).rounded() * unit, oy = (cy / unit).rounded() * unit
        for j in -r...r { for i in -r...r where i * i + j * j <= r * r + 1 {
            ctx.fill(CGRect(x: ox + CGFloat(i) * unit, y: oy + CGFloat(j) * unit, width: unit, height: unit))
        } }
    }

    private static func resample(_ img: CGImage, to size: Int) -> CGImage? {
        guard let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.interpolationQuality = .high
        ctx.draw(img, in: CGRect(x: 0, y: 0, width: size, height: size))
        return ctx.makeImage()
    }

    static func writePNG(_ img: CGImage, to url: URL) throws {
        let rep = NSBitmapImageRep(cgImage: img)
        guard let data = rep.representation(using: .png, properties: [:]) else {
            throw NSError(domain: "GameIcon", code: 1, userInfo: [NSLocalizedDescriptionKey: "PNG encode failed"])
        }
        try data.write(to: url)
    }

    /// Writes <dir>/AppIcon.iconset (all 10 slots), <dir>/AppIcon.png (1024) and, via iconutil,
    /// <dir>/AppIcon.icns.
    static func writeAll(sprite: CGImage, to dir: URL) throws {
        let set = dir.appendingPathComponent("AppIcon.iconset", isDirectory: true)
        try? FileManager.default.removeItem(at: set)
        try FileManager.default.createDirectory(at: set, withIntermediateDirectories: true)
        for base in [16, 32, 128, 256, 512] {
            for (mult, suffix) in [(1, ""), (2, "@2x")] {
                guard let img = render(size: base * mult, sprite: sprite) else { continue }
                try writePNG(img, to: set.appendingPathComponent("icon_\(base)x\(base)\(suffix).png"))
            }
        }
        if let master = render(size: 1024, sprite: sprite) { try writePNG(master, to: dir.appendingPathComponent("AppIcon.png")) }
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
        p.arguments = ["-c", "icns", set.path, "-o", dir.appendingPathComponent("AppIcon.icns").path]
        try p.run(); p.waitUntilExit()
        if p.terminationStatus != 0 { throw NSError(domain: "GameIcon", code: 2, userInfo: [NSLocalizedDescriptionKey: "iconutil failed"]) }
        try? FileManager.default.removeItem(at: set)
    }
}
