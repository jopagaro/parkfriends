// Hidden WebKit snapshot + pixel-sharpness check for the Mac wrapper.
//
// Loads the game in a WKWebView configured like the app (GameSchemeHandler, NativeBridge user
// scripts, same WKWebViewConfiguration), but:
//   - no Dock icon and never activates (activation policy .prohibited)
//   - borderless window placed far off-screen (never on any display; aborts if it would be)
//   - silent: the mute script (no AudioContext is ever created) plus ?mute in every URL
//   - throwaway, non-persistent website data store (never touches the app's saves)
// For each shot it waits for boot, snapshots at the requested device scale (default 2x, retina),
// and measures whether the CSS upscale of the low-res canvas is nearest-neighbour (hard pixel
// edges) or interpolated (blurry). Writes <out>/<name>.png, <name>-zoom.png and report.json.
//
// Two paths are checked, because macOS shows the compositor's output while takeSnapshot is a
// software paint:
//   "verdict"           pixel analysis of the takeSnapshot image (WebKit's paint of the canvas)
//   "compositorVerdict" the live CoreAnimation layer tree (UI-side compositing keeps it in this
//                       process): either the canvas is painted into device-resolution tiles
//                       (no compositor scaling, so the paint path decides) or it has its own layer,
//                       in which case that layer's magnificationFilter must be "nearest".
//
// Build + run: mac/tools/sharpness-check.sh [out-dir]
//
// Other modes (same hidden setup):
//   --icon        export Shelly's sprite from the running game and write AppIcon.png / AppIcon.icns
//                 into --out (see game_icon.swift; wrapper: mac/tools/make-icon.sh)
//   --menu-check  build the app's menu bar (AppChrome) in this windowless process, let AppKit
//                 adjust it, and dump it plus the About panel options read from --app's Info.plist
import AppKit
import WebKit

@MainActor
final class OffscreenWindow: NSWindow {
    // Never let AppKit pull the window back onto a screen.
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

/// Calls `-[obj sel:(BOOL)]` / `-[obj sel:(CGFloat)]` if the object implements it.
@MainActor func callSetter(_ obj: NSObject, _ name: String, bool: Bool? = nil, cgFloat: CGFloat? = nil) -> Bool {
    let sel = NSSelectorFromString(name)
    guard obj.responds(to: sel), let imp = obj.method(for: sel) else { return false }
    if let bool {
        typealias F = @convention(c) (NSObject, Selector, Bool) -> Void
        unsafeBitCast(imp, to: F.self)(obj, sel, bool)
    } else if let cgFloat {
        typealias F = @convention(c) (NSObject, Selector, CGFloat) -> Void
        unsafeBitCast(imp, to: F.self)(obj, sel, cgFloat)
    }
    return true
}

func progress(_ s: String) { FileHandle.standardError.write(Data("[snapshot] \(s)\n".utf8)) }

struct Shot { let name: String; let query: String; let settle: Double; let ready: String }

@MainActor
final class SnapshotRunner: NSObject {
    let gameDir: URL, outDir: URL, size: NSSize, scale: CGFloat
    var window: OffscreenWindow!
    var webView: WKWebView!
    var report: [String: Any] = [:]

    init(gameDir: URL, outDir: URL, size: NSSize, scale: CGFloat) {
        self.gameDir = gameDir; self.outDir = outDir; self.size = size; self.scale = scale
    }

    func setUp() -> Bool {
        let frame = NSRect(x: -30000, y: -30000, width: size.width, height: size.height)
        if NSScreen.screens.contains(where: { $0.frame.intersects(frame) }) { return false }
        window = OffscreenWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.hasShadow = false
        window.ignoresMouseEvents = true
        window.isExcludedFromWindowsMenu = true
        window.collectionBehavior = [.transient, .ignoresCycle, .fullScreenNone]
        window.backgroundColor = .black

        // Same configuration as AppDelegate.makeWebView(), except the throwaway data store.
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.setURLSchemeHandler(GameSchemeHandler(root: gameDir), forURLScheme: GameSchemeHandler.scheme)
        config.mediaTypesRequiringUserActionForPlayback = []
        config.suppressesIncrementalRendering = true
        config.preferences.isElementFullscreenEnabled = false
        NativeBridge(savesDirectory: outDir.appendingPathComponent("unused-saves"))
            .install(into: config.userContentController, blockContextMenu: true, muted: true)
        webView = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: config)
        webView.underPageBackgroundColor = .black
        if webView.responds(to: NSSelectorFromString("setDrawsBackground:")) { webView.setValue(false, forKey: "drawsBackground") }
        window.contentView = webView

        // Keep WebKit rendering even though the window is not on a screen (test-only SPI). KVC can't
        // reach these underscore setters, so call the methods directly.
        if callSetter(webView, "_setWindowOcclusionDetectionEnabled:", bool: false) { report["occlusionDetection"] = "disabled" }
        // Off-screen windows may not get a retina backing; force the page's device scale (test-only SPI).
        if window.backingScaleFactor != scale, callSetter(webView, "_setOverrideDeviceScaleFactor:", cgFloat: scale) {
            report["overrideDeviceScaleFactor"] = scale
        }
        window.orderBack(nil)   // ordered in (WebKit needs a visible window) but off every display
        if NSScreen.screens.contains(where: { $0.frame.intersects(window.frame) }) { window.orderOut(nil); return false }
        report["windowFrame"] = NSStringFromRect(window.frame)
        report["windowBackingScale"] = window.backingScaleFactor
        return true
    }

    func run(_ shots: [Shot]) async {
        var results: [[String: Any]] = []
        for shot in shots {
            var r: [String: Any] = ["name": shot.name, "query": shot.query]
            progress("loading \(shot.name) \(shot.query)")
            webView.load(URLRequest(url: URL(string: "parkfriends://app/index.html" + shot.query)!))
            for _ in 0..<100 where webView.isLoading { try? await Task.sleep(nanoseconds: 100_000_000) }
            progress("\(shot.name) loaded (isLoading=\(webView.isLoading))")
            var ready = false
            for _ in 0..<200 {   // up to 20 s
                if (try? await webView.evaluateJavaScript(shot.ready)) as? Bool == true { ready = true; break }
                try? await Task.sleep(nanoseconds: 100_000_000)
            }
            r["ready"] = ready
            progress("\(shot.name) ready=\(ready)")
            try? await Task.sleep(nanoseconds: UInt64(shot.settle * 1e9))
            let info = (try? await webView.evaluateJavaScript(Self.pageInfoJS)) as? [String: Any] ?? [:]
            r["page"] = info
            if let cg = await snapshot() {
                r["snapshotPixels"] = [cg.width, cg.height]
                write(cg, to: shot.name + ".png")
                r.merge(analyze(cg, info: info, name: shot.name)) { a, _ in a }
            } else {
                r["snapshot"] = "failed"
            }
            // The on-screen path (the window server can't capture an off-screen window, so read the layers).
            let layers = layerReport()
            r["compositorLayers"] = layers
            r["compositorVerdict"] = compositorVerdict(layers, info: info)
            results.append(r)
        }
        report["shots"] = results
        if let data = try? JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: outDir.appendingPathComponent("report.json"))
            FileHandle.standardOutput.write(data); FileHandle.standardOutput.write(Data("\n".utf8))
        }
        window.orderOut(nil)
    }

    /// Loads the title screen and returns Shelly's down-facing idle frame (16x21) as a CGImage.
    func exportShelly() async -> CGImage? {
        webView.load(URLRequest(url: URL(string: "parkfriends://app/index.html?mute")!))
        for _ in 0..<100 where webView.isLoading { try? await Task.sleep(nanoseconds: 100_000_000) }
        for _ in 0..<200 {
            if (try? await webView.evaluateJavaScript("!!(window.game && game.scenes.length)")) as? Bool == true { break }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        let js = "const m = await import('./src/art/characters.js'); return m.partySprite('shelly').down.idle.toDataURL('image/png');"
        guard let url = try? await webView.callAsyncJavaScript(js, arguments: [:], in: nil, contentWorld: .page) as? String,
              let comma = url.firstIndex(of: ","), let data = Data(base64Encoded: String(url[url.index(after: comma)...])),
              let src = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        return CGImageSourceCreateImageAtIndex(src, 0, nil)
    }

    static let pageInfoJS = """
    (() => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect(), cs = getComputedStyle(c);
      return { dpr: devicePixelRatio, inner: [innerWidth, innerHeight], canvasPx: [c.width, c.height],
               cssRect: [b.left, b.top, b.width, b.height], imageRendering: cs.imageRendering,
               inlineImageRendering: c.style.imageRendering,
               scenes: (window.game && game.scenes || []).map(s => s.name || '?'),
               map: window.game && game.state && game.state.map, audioCtor: typeof window.AudioContext };
    })()
    """

    private func snapshot() async -> CGImage? {
        let cfg = WKSnapshotConfiguration()
        cfg.rect = webView.bounds
        let image: NSImage? = await withCheckedContinuation { c in
            webView.takeSnapshot(with: cfg) { img, _ in c.resume(returning: img) }
        }
        guard let image else { return nil }
        // Largest bitmap representation = device pixels.
        let reps = image.representations.compactMap { $0 as? NSBitmapImageRep }
        if let best = reps.max(by: { $0.pixelsWide < $1.pixelsWide }), let cg = best.cgImage { return cg }
        var rect = NSRect(origin: .zero, size: image.size)
        return image.cgImage(forProposedRect: &rect, context: nil, hints: nil)
    }

    /// With UI-side compositing WebKit's CALayer tree lives in this process. Report the big layers
    /// that carry contents (the canvas) and their scaling filters: "nearest" = hard pixel edges on
    /// screen, "linear" = blurry.
    private func layerReport() -> [[String: Any]] {
        var out: [[String: Any]] = []
        func walk(_ l: CALayer, _ depth: Int) {
            let b = l.bounds.size
            if b.width >= 300, b.height >= 150 {
                out.append(["class": String(describing: type(of: l)), "depth": depth,
                            "bounds": [Double(b.width), Double(b.height)], "contentsScale": Double(l.contentsScale),
                            "magnificationFilter": l.magnificationFilter.rawValue,
                            "minificationFilter": l.minificationFilter.rawValue,
                            "hasContents": l.contents != nil, "name": l.name ?? ""])
            }
            for s in l.sublayers ?? [] where out.count < 40 { walk(s, depth + 1) }
        }
        if let root = webView.layer { walk(root, 0) }
        return out
    }

    /// Large layers with contents at the canvas's size = the canvas has its own composited layer, so
    /// CoreAnimation scales it and its magnificationFilter decides. Otherwise the canvas is painted
    /// into page tiles; if those tiles are at device scale nothing is scaled by the compositor.
    private func compositorVerdict(_ layers: [[String: Any]], info: [String: Any]) -> String {
        let css = info["cssRect"] as? [Double] ?? []
        guard css.count == 4 else { return "unknown" }
        let canvasLayers = layers.filter {
            ($0["hasContents"] as? Bool) == true && (($0["bounds"] as? [Double]) ?? []).elementsEqual([css[2], css[3]]) { abs($0 - $1) < 1 }
        }
        if !canvasLayers.isEmpty {
            let nearest = canvasLayers.allSatisfy { ($0["magnificationFilter"] as? String) == CALayerContentsFilter.nearest.rawValue }
            return nearest ? "SHARP (own layer, nearest filter)" : "BLURRY (own layer, linear filter)"
        }
        let tiles = layers.filter { ($0["name"] as? String ?? "").hasPrefix("tile at") }
        if !tiles.isEmpty, tiles.allSatisfy({ abs(($0["contentsScale"] as? Double ?? 0) - Double(scale)) < 0.01 }) {
            return "SHARP (painted into \(Int(scale))x device tiles; no compositor scaling)"
        }
        return "unknown"
    }

    private func write(_ cg: CGImage, to name: String) {
        let rep = NSBitmapImageRep(cgImage: cg)
        try? rep.representation(using: .png, properties: [:])?.write(to: outDir.appendingPathComponent(name))
    }

    /// Nearest-neighbour upscale => every source pixel becomes a uniform k x k block and no device
    /// pixel differs from BOTH horizontal (or both vertical) neighbours. Interpolation breaks both.
    private func analyze(_ cg: CGImage, info: [String: Any], name: String) -> [String: Any] {
        let w = cg.width, h = cg.height
        var px = [UInt32](repeating: 0, count: w * h)
        let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                            space: CGColorSpace(name: CGColorSpace.sRGB)!,
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        ctx.interpolationQuality = .none
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
        // Bitmap-context memory is top-down: row 0 is the top of the image.
        func at(_ x: Int, _ y: Int) -> UInt32 { px[y * w + x] }

        let devScale = Double(w) / Double(size.width)
        let canvasPx = info["canvasPx"] as? [Double] ?? [0, 0]
        let css = info["cssRect"] as? [Double] ?? [0, 0, Double(size.width), Double(size.height)]
        let x0 = Int((css[0] * devScale).rounded()), y0 = Int((css[1] * devScale).rounded())
        let cw = Int((css[2] * devScale).rounded()), ch = Int((css[3] * devScale).rounded())
        let k = canvasPx[0] > 0 ? Double(cw) / canvasPx[0] : 0   // device px per source px
        let x1 = min(w, x0 + cw), y1 = min(h, y0 + ch)

        var hIso = 0, vIso = 0, n = 0
        var colors = Set<UInt32>()
        for y in max(1, y0 + 1)..<(y1 - 1) {
            for x in max(1, x0 + 1)..<(x1 - 1) {
                let p = at(x, y)
                colors.insert(p)
                if p != at(x - 1, y) && p != at(x + 1, y) { hIso += 1 }
                if p != at(x, y - 1) && p != at(x, y + 1) { vIso += 1 }
                n += 1
            }
        }
        // Block uniformity on the integer grid (only meaningful for integer k).
        var uniform = 0, blocks = 0
        let ki = Int(k.rounded())
        if ki >= 2, abs(k - Double(ki)) < 0.01 {
            var by = y0
            while by + ki <= y1 {
                var bx = x0
                while bx + ki <= x1 {
                    let c0 = at(bx, by); var same = true
                    outer: for yy in by..<(by + ki) { for xx in bx..<(bx + ki) where at(xx, yy) != c0 { same = false; break outer } }
                    if same { uniform += 1 }
                    blocks += 1; bx += ki
                }
                by += ki
            }
        }
        // Zoomed crop (centre of the frame, where the player / title text is), x4 nearest.
        let cs = 96 * Int(devScale.rounded())
        let cx = max(0, min(w - cs, (x0 + x1) / 2 - cs / 2)), cy = max(0, min(h - cs, (y0 + y1) / 2 - cs / 2 - (name == "title" ? ch / 4 : 0)))
        if let crop = cg.cropping(to: CGRect(x: cx, y: cy, width: cs, height: cs)) {
            let z = 4
            let zc = CGContext(data: nil, width: cs * z, height: cs * z, bitsPerComponent: 8, bytesPerRow: 0,
                               space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
            zc.interpolationQuality = .none
            zc.draw(crop, in: CGRect(x: 0, y: 0, width: cs * z, height: cs * z))
            if let zi = zc.makeImage() { write(zi, to: name + "-zoom.png") }
        }
        let hFrac = n > 0 ? Double(hIso) / Double(n) : -1, vFrac = n > 0 ? Double(vIso) / Double(n) : -1
        let uFrac = blocks > 0 ? Double(uniform) / Double(blocks) : -1
        return [
            "devicePxPerSourcePx": k,
            "canvasDeviceRect": [x0, y0, cw, ch],
            "isolatedTransitionFracH": hFrac, "isolatedTransitionFracV": vFrac,
            "uniformBlockFrac": uFrac, "blocks": blocks,
            "distinctColorsInCanvas": colors.count,
            "verdict": k < 1.5 ? "SHARP (1:1, no upscale)"
                : (hFrac < 0.001 && vFrac < 0.001 && (uFrac < 0 || uFrac > 0.995)) ? "SHARP" : "BLURRY",
        ]
    }
}

@main
struct WebKitSnapshot {
    static func main() {
        MainActor.assumeIsolated {
            let args = CommandLine.arguments
            func arg(_ k: String) -> String? { args.firstIndex(of: k).flatMap { $0 + 1 < args.count ? args[$0 + 1] : nil } }
            // --menu-check writes nothing, so it needs no --out.
            guard let game = arg("--game-dir"),
                  let out = arg("--out") ?? (args.contains("--menu-check") ? NSTemporaryDirectory() : nil) else {
                FileHandle.standardError.write(Data("usage: webkit-snapshot --game-dir <game> --out <dir> [--size 1280x720] [--scale 2]\n".utf8))
                exit(2)
            }
            let sz = (arg("--size") ?? "1280x720").split(separator: "x").compactMap { Double($0) }
            let scale = CGFloat(Double(arg("--scale") ?? "2") ?? 2)
            let outDir = URL(fileURLWithPath: out, isDirectory: true)
            try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

            let app = NSApplication.shared
            app.setActivationPolicy(.prohibited)   // no Dock icon, cannot activate
            let runner = SnapshotRunner(gameDir: URL(fileURLWithPath: game, isDirectory: true), outDir: outDir,
                                        size: NSSize(width: sz.first ?? 1280, height: sz.last ?? 720), scale: scale)
            let shots = [
                Shot(name: "title", query: "?mute", settle: 2.0,
                     ready: "!!(window.game && game.scenes.length)"),
                Shot(name: "park", query: "?map=park&spawn=newgame&ch=1&mute", settle: 2.5,
                     ready: "!!(window.game && game.overworld && game.state && game.state.map === 'park')"),
            ]
            if args.contains("--menu-check") {
                Task { @MainActor in
                    try? await Task.sleep(nanoseconds: 200_000_000)
                    NSApp.mainMenu = AppChrome.makeMainMenu(handler: nil, debug: args.contains("--debug"))
                    try? await Task.sleep(nanoseconds: 500_000_000)   // let AppKit add/adjust items
                    var dump: [String: Any] = [:]
                    dump["menu"] = NSApp.mainMenu?.items.map { top -> [String: Any] in
                        ["title": top.title, "items": (top.submenu?.items ?? []).filter { !$0.isSeparatorItem }.map { i in
                            ["title": i.title, "action": i.action.map(NSStringFromSelector) ?? "",
                             "key": i.keyEquivalent, "modifiers": i.keyEquivalentModifierMask.rawValue,
                             "hidden": i.isHidden, "keyWhenHidden": i.allowsKeyEquivalentWhenHidden]
                        }]
                    } ?? []
                    if let appPath = arg("--app"), let bundle = Bundle(path: appPath) {
                        dump["about"] = AppChrome.aboutOptions(bundle: bundle).reduce(into: [String: String]()) { d, kv in
                            d[kv.key.rawValue] = (kv.value as? NSAttributedString)?.string ?? "\(kv.value)"
                        }
                    }
                    if let data = try? JSONSerialization.data(withJSONObject: dump, options: [.prettyPrinted, .sortedKeys]) {
                        FileHandle.standardOutput.write(data); FileHandle.standardOutput.write(Data("\n".utf8))
                    }
                    exit(0)
                }
                app.run()
            }
            Task { @MainActor in
                // Let NSApplication finish launching before creating windows.
                try? await Task.sleep(nanoseconds: 200_000_000)
                progress("setting up off-screen web view")
                guard runner.setUp() else {
                    FileHandle.standardError.write(Data("refusing: off-screen window would intersect a display\n".utf8))
                    exit(3)
                }
                progress("window \(runner.report["windowFrame"] ?? "?") backing \(runner.report["windowBackingScale"] ?? "?")")
                if args.contains("--icon") {
                    guard let sprite = await runner.exportShelly() else { progress("sprite export failed"); exit(4) }
                    progress("sprite \(sprite.width)x\(sprite.height)")
                    do { try GameIcon.writeAll(sprite: sprite, to: outDir) } catch { progress("icon failed: \(error)"); exit(5) }
                    runner.window.orderOut(nil)
                    progress("wrote \(outDir.path)/AppIcon.png and AppIcon.icns")
                    exit(0)
                }
                await runner.run(shots)
                progress("done")
                exit(0)
            }
            app.run()
        }
    }
}
