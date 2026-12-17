import AppKit
import WebKit

/// Headless-ish smoke test, so the wrapper can be verified from a terminal / CI without a person
/// looking at the window:
///
///   "build/Park Friends.app/Contents/MacOS/ParkFriends" --selftest /tmp/pf-selftest
///
/// Launches the game normally, waits for it to boot, then writes
///   <dir>/selftest.json   page + window facts (scenes, canvas size, focus, audio state, gamepad API,
///                         localStorage persistence probe, save-bridge round trip, 404s, JS errors)
///   <dir>/snapshot.png    what the web view is drawing
/// and quits. Run it twice: the second run's `storage.probePrevious` is the value the first run
/// wrote, which proves localStorage survived a relaunch. Add `--selftest-cleanup` to delete the
/// probe key instead of writing a new one. `--selftest-fullscreen` also enters and leaves full screen
/// (writes snapshot-fullscreen.png). `--selftest-quit-delay <seconds>` (default 2) controls
/// how long it waits after writing before quitting.
///
/// The self-test is silent: it implies `--mute` (no AudioContext is ever created) unless
/// `--selftest-audio` is passed. It only touches its own probe keys (`parkfriends.selftest.*`),
/// never real save slots.
@MainActor
final class SelfTest {
    private unowned let app: AppDelegate
    private let outDir: URL
    private let cleanup: Bool
    private let quitDelay: Double
    private let testFullScreen: Bool
    private var report: [String: Any] = [:]

    static func fromCommandLine(app: AppDelegate) -> SelfTest? {
        let args = CommandLine.arguments
        guard let i = args.firstIndex(of: "--selftest"), i + 1 < args.count else { return nil }
        let dir = URL(fileURLWithPath: (args[i + 1] as NSString).expandingTildeInPath, isDirectory: true)
        var delay = 2.0
        if let j = args.firstIndex(of: "--selftest-quit-delay"), j + 1 < args.count, let d = Double(args[j + 1]) { delay = d }
        return SelfTest(app: app, outDir: dir, cleanup: args.contains("--selftest-cleanup"), quitDelay: delay,
                        testFullScreen: args.contains("--selftest-fullscreen"))
    }

    private init(app: AppDelegate, outDir: URL, cleanup: Bool, quitDelay: Double, testFullScreen: Bool) {
        self.app = app
        self.outDir = outDir
        self.cleanup = cleanup
        self.quitDelay = quitDelay
        self.testFullScreen = testFullScreen
    }

    func start() {
        try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
        Task { @MainActor in
            await self.run()
        }
    }

    private func run() async {
        let started = Date()
        // Wait until the game has pushed its first scene (title screen), up to 15 s.
        var booted = false
        for _ in 0..<150 {
            if let n = try? await app.webView.evaluateJavaScript("(window.game && game.scenes.length) || 0") as? Int, n > 0 {
                booted = true
                break
            }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        report["booted"] = booted
        report["muted"] = AppDelegate.launchMuted
        report["bootSeconds"] = Date().timeIntervalSince(started)
        // Let a few frames render.
        try? await Task.sleep(nanoseconds: 1_500_000_000)

        do {
            let result = try await app.webView.callAsyncJavaScript(Self.pageProbeJS, arguments: ["cleanup": cleanup],
                                                                   in: nil, contentWorld: .page)
            report["page"] = result
        } catch {
            report["pageError"] = String(describing: error)
        }

        let w = app.window!
        report["window"] = [
            "title": w.title,
            "contentSize": [w.contentLayoutRect.width, w.contentLayoutRect.height],
            "contentMinSize": [w.contentMinSize.width, w.contentMinSize.height],
            "resizable": w.styleMask.contains(.resizable),
            "fullScreenPrimary": w.collectionBehavior.contains(.fullScreenPrimary),
            "isKeyWindow": w.isKeyWindow,
            "webViewIsFirstResponder": w.firstResponder === app.webView,
            "backgroundIsBlack": w.backgroundColor == .black,
        ]
        report["webView"] = [
            "url": app.webView.url?.absoluteString ?? "",
            "allowsMagnification": app.webView.allowsMagnification,
            "mediaTypesRequiringUserAction": app.webView.configuration.mediaTypesRequiringUserActionForPlayback.rawValue,
            "dataStoreIsPersistent": app.webView.configuration.websiteDataStore.isPersistent,
            "userAgent": (try? await app.webView.evaluateJavaScript("navigator.userAgent") as? String) ?? "",
        ]
        report["scheme"] = ["served": app.schemeHandler.servedCount, "missing": app.schemeHandler.missing]
        report["pageErrors"] = app.bridge.pageErrors
        report["menu"] = NSApp.mainMenu?.items.map { item in
            [item.title: item.submenu?.items.filter { !$0.isSeparatorItem }.map { "\($0.title) [\($0.keyEquivalentModifierMask.rawValue):\($0.keyEquivalent)]\($0.isHidden ? " (hidden, keyEquivWhenHidden=\($0.allowsKeyEquivalentWhenHidden))" : "")" } ?? []]
        } ?? []

        await snapshot(name: "snapshot.png")
        if testFullScreen { await fullScreenRoundTrip() }
        write()

        try? await Task.sleep(nanoseconds: UInt64(quitDelay * 1_000_000_000))
        NSApp.terminate(nil)
    }

    /// Enter full screen, record what the page sees, snapshot, and leave again.
    private func fullScreenRoundTrip() async {
        let w = app.window!
        let viewportJS = "[innerWidth, innerHeight, (window.screen && document.getElementById('screen').width) || 0]"
        w.toggleFullScreen(nil)
        try? await Task.sleep(nanoseconds: 2_500_000_000)
        var fs: [String: Any] = ["entered": w.styleMask.contains(.fullScreen),
                                 "contentSize": [w.contentLayoutRect.width, w.contentLayoutRect.height]]
        fs["pageViewport"] = try? await app.webView.evaluateJavaScript(viewportJS)
        await snapshot(name: "snapshot-fullscreen.png", key: "fullScreenSnapshot")
        w.toggleFullScreen(nil)
        try? await Task.sleep(nanoseconds: 2_000_000_000)
        fs["exited"] = !w.styleMask.contains(.fullScreen)
        fs["pageViewportAfterExit"] = try? await app.webView.evaluateJavaScript(viewportJS)
        report["fullScreen"] = fs
    }

    private func snapshot(name: String, key: String = "snapshot") async {
        let image: NSImage? = await withCheckedContinuation { cont in
            app.webView.takeSnapshot(with: nil) { image, _ in cont.resume(returning: image) }
        }
        guard let image, let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
              let png = rep.representation(using: .png, properties: [:]) else {
            report[key] = "failed"
            return
        }
        let url = outDir.appendingPathComponent(name)
        try? png.write(to: url)
        report[key] = url.path
    }

    private func write() {
        let url = outDir.appendingPathComponent("selftest.json")
        if let data = try? JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: url)
            FileHandle.standardOutput.write(data)
            FileHandle.standardOutput.write(Data("\n".utf8))
        }
    }

    /// Runs in the page (callAsyncJavaScript body; `cleanup` is an argument).
    static let pageProbeJS = """
    const r = {};
    r.href = location.href;
    r.origin = location.origin;
    r.isSecureContext = window.isSecureContext;
    r.documentHasFocus = document.hasFocus();
    r.scenes = (window.game && game.scenes || []).map(s => s.name || (s.constructor && s.constructor.name) || '?');
    const c = document.getElementById('screen');
    r.canvas = c ? { width: c.width, height: c.height, cssWidth: c.style.width, cssHeight: c.style.height } : null;
    r.viewport = { innerWidth, innerHeight, devicePixelRatio };
    r.userSelect = getComputedStyle(document.body).webkitUserSelect || getComputedStyle(document.body).userSelect;

    // Audio: with mediaTypesRequiringUserActionForPlayback = [] a context starts without a gesture.
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const ac = new AC();
      r.audioStateImmediately = ac.state;
      try { await ac.resume(); } catch (e) { r.audioResumeError = String(e); }
      await new Promise(res => setTimeout(res, 300));
      r.audioStateAfterResume = ac.state;
      r.audioCurrentTimeAdvanced = ac.currentTime > 0;
      await ac.close();
    } else r.audio = 'unavailable';
    // The game's own audio engine (started by the launch "gesture" in NativeBridge.desktopChromeJS).
    try { const a = await import('./src/core/audio.js'); r.gameAudio = a.audioStats ? a.audioStats() : 'no audioStats'; }
    catch (e) { r.gameAudioError = String(e); }

    // Gamepad API (pads only appear after a button press on a connected controller).
    r.gamepadApi = typeof navigator.getGamepads;
    try { r.gamepads = Array.from(navigator.getGamepads() || []).filter(Boolean).map(p => p.id); }
    catch (e) { r.gamepadError = String(e); }
    r.gamepadEventsSupported = 'ongamepadconnected' in window;

    // localStorage persistence probe.
    const K = 'parkfriends.selftest.probe';
    const storage = { probePrevious: localStorage.getItem(K) };
    if (cleanup) { localStorage.removeItem(K); storage.action = 'removed'; }
    else { storage.probeWritten = new Date().toISOString(); localStorage.setItem(K, storage.probeWritten); storage.action = 'wrote'; }
    storage.saveSlotsPresent = Object.keys(localStorage).filter(k => k.startsWith('parkfriends.save.')).length;
    r.storage = storage;

    // Native save bridge round trip (own key, removed again).
    try {
      const h = window.webkit.messageHandlers.save, BK = 'parkfriends.selftest.bridge';
      const b = {};
      b.set = await h.postMessage({ op: 'set', key: BK, value: '{"ok":true}' });
      b.get = await h.postMessage({ op: 'get', key: BK });
      b.listed = (await h.postMessage({ op: 'list' })).includes(BK);
      b.remove = await h.postMessage({ op: 'remove', key: BK });
      b.getAfterRemove = await h.postMessage({ op: 'get', key: BK });
      try { await h.postMessage({ op: 'set', key: '../escape', value: 'x' }); b.rejectsBadKey = false; }
      catch (e) { b.rejectsBadKey = true; }
      r.saveBridge = b;
    } catch (e) { r.saveBridgeError = String(e); }

    // Is the frame actually drawing something (not a blank/black canvas)?
    try {
      const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data;
      let lit = 0; const seen = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) { if (d[i] + d[i + 1] + d[i + 2] > 30) lit++; seen.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4)); }
      r.canvasSample = { litSamples: lit, distinctColors: seen.size };
    } catch (e) { r.canvasSampleError = String(e); }
    return r;
    """
}
