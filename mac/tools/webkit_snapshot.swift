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
// Build + run: mac/tools/sharpness-check.sh [out-dir]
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
final class SnapshotRunner: NSObject, WKNavigationDelegate {
    let gameDir: URL, outDir: URL, size: NSSize, scale: CGFloat
    var window: OffscreenWindow!
    var webView: WKWebView!
    var report: [String: Any] = [:]
    private var navDone: CheckedContinuation<Void, Never>?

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
        progress("window created")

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
        webView.navigationDelegate = self
        webView.underPageBackgroundColor = .black
        if webView.responds(to: NSSelectorFromString("setDrawsBackground:")) { webView.setValue(false, forKey: "drawsBackground") }
        window.contentView = webView
        progress("web view attached")

        // Keep WebKit rendering even though the window is not on a screen (test-only SPI). KVC can't
        // reach these underscore setters, so call the methods directly.
        if callSetter(webView, "_setWindowOcclusionDetectionEnabled:", bool: false) { report["occlusionDetection"] = "disabled" }
        progress("occlusion set")
        // Off-screen windows may not get a retina backing; force the page's device scale (test-only SPI).
        if window.backingScaleFactor != scale, callSetter(webView, "_setOverrideDeviceScaleFactor:", cgFloat: scale) {
            report["overrideDeviceScaleFactor"] = scale
        }
        progress("scale set")
        window.orderBack(nil)   // ordered in (WebKit needs a visible window) but off every display
        progress("ordered back")
        if NSScreen.screens.contains(where: { $0.frame.intersects(window.frame) }) { window.orderOut(nil); return false }
        report["windowFrame"] = NSStringFromRect(window.frame)
        report["windowBackingScale"] = window.backingScaleFactor
        return true
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { navDone?.resume(); navDone = nil }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) { navDone?.resume(); navDone = nil }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) { navDone?.resume(); navDone = nil }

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
            // The on-screen path: WebKit's takeSnapshot on macOS is a software paint, while the
            // display shows CoreAnimation compositing (layer magnification filter). Grab what the
            // window server composited for this off-screen window too (silent, -x).
            if let comp = windowServerCapture(name: shot.name) {
                var c = analyze(comp, info: info, name: shot.name + "-window")
                c["pixels"] = [comp.width, comp.height]
                r["windowServerCapture"] = c
            } else {
                r["windowServerCapture"] = "unavailable"
            }
            results.append(r)
        }
        report["shots"] = results
        if let data = try? JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: outDir.appendingPathComponent("report.json"))
            FileHandle.standardOutput.write(data); FileHandle.standardOutput.write(Data("\n".utf8))
        }
        window.orderOut(nil)
    }

    static let pageInfoJS = """
    (() => {
      const c = document.getElementById('screen'), b = c.getBoundingClientRect(), cs = getComputedStyle(c);
      return { dpr: devicePixelRatio, inner: [innerWidth, innerHeight], canvasPx: [c.width, c.height],
               cssRect: [b.left, b.top, b.width, b.height], imageRendering: cs.imageRendering,
               inlineImageRendering: c.style.imageRendering, scale: window.game ? undefined : null,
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

    private func windowServerCapture(name: String) -> CGImage? {
        let url = outDir.appendingPathComponent(name + "-window.png")
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
        p.arguments = ["-x", "-o", "-l", String(window.windowNumber), url.path]
        guard (try? p.run()) != nil else { return nil }
        p.waitUntilExit()
        guard p.terminationStatus == 0, let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        return CGImageSourceCreateImageAtIndex(src, 0, nil)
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
        // CGContext rows are bottom-up when drawn this way; flip index for top-left origin.
        func at(_ x: Int, _ y: Int) -> UInt32 { px[(h - 1 - y) * w + x] }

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
            "verdict": (hFrac < 0.001 && vFrac < 0.001 && (uFrac < 0 || uFrac > 0.995)) ? "SHARP" : "BLURRY",
        ]
    }
}

@main
struct WebKitSnapshot {
    static func main() {
        MainActor.assumeIsolated {
            let args = CommandLine.arguments
            func arg(_ k: String) -> String? { args.firstIndex(of: k).flatMap { $0 + 1 < args.count ? args[$0 + 1] : nil } }
            guard let game = arg("--game-dir"), let out = arg("--out") else {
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
            Task { @MainActor in
                // Let NSApplication finish launching before creating windows.
                try? await Task.sleep(nanoseconds: 200_000_000)
                progress("setting up off-screen web view")
                guard runner.setUp() else {
                    FileHandle.standardError.write(Data("refusing: off-screen window would intersect a display\n".utf8))
                    exit(3)
                }
                progress("window \(runner.report["windowFrame"] ?? "?") backing \(runner.report["windowBackingScale"] ?? "?")")
                await runner.run(shots)
                progress("done")
                exit(0)
            }
            app.run()
        }
    }
}
