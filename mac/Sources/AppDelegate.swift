import AppKit
import WebKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    #if DEBUG
    static let isDebugBuild = true
    #else
    static let isDebugBuild = false
    #endif

    private(set) var window: GameWindow!
    private(set) var webView: GameWebView!
    private(set) var schemeHandler: GameSchemeHandler!
    private(set) var bridge: NativeBridge!
    private var displaySleepActivity: NSObjectProtocol?
    private var selfTest: SelfTest?
    /// Called once the first page load finishes (self-test hooks in here).
    private var onFirstLoad: (() -> Void)?

    // MARK: - lifecycle

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSWindow.allowsAutomaticWindowTabbing = false
        NSApp.mainMenu = makeMainMenu()

        let gameRoot = Self.resolveGameRoot()
        FileHandle.standardError.write(Data("[parkfriends] serving game from \(gameRoot.path)\n".utf8))

        schemeHandler = GameSchemeHandler(root: gameRoot)
        schemeHandler.verbose = ProcessInfo.processInfo.environment["PARKFRIENDS_VERBOSE"] == "1"
        bridge = NativeBridge(savesDirectory: NativeBridge.defaultSavesDirectory())

        webView = makeWebView()
        window = GameWindow()
        window.contentView = webView
        window.delegate = self
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(webView)   // arrow keys / Z / X work without clicking first
        if #available(macOS 14.0, *) { NSApp.activate() } else { NSApp.activate(ignoringOtherApps: true) }

        if let test = SelfTest.fromCommandLine(app: self) {
            selfTest = test
            onFirstLoad = { test.start() }
            // A self-test run quits itself a few seconds after boot. Say so in the title bar, so
            // nobody mistakes it for a playable copy that "crashed" when it closes.
            window.title = "Park Friends (self-test, closes automatically)"
        }
        loadGame()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    // A controller does not count as user activity for the display-sleep timer, so keep the
    // display awake while the game is the active app (released as soon as it isn't).
    func applicationDidBecomeActive(_ notification: Notification) {
        guard displaySleepActivity == nil else { return }
        displaySleepActivity = ProcessInfo.processInfo.beginActivity(
            options: [.idleDisplaySleepDisabled, .userInitiated], reason: "Playing Park Friends")
    }

    func applicationDidResignActive(_ notification: Notification) {
        if let a = displaySleepActivity { ProcessInfo.processInfo.endActivity(a); displaySleepActivity = nil }
    }

    // MARK: - web view

    private func makeWebView() -> GameWebView {
        let config = WKWebViewConfiguration()
        // Persistent store: localStorage (the game's saves) lives in ~/Library/WebKit/<bundle id>/
        // and survives relaunches. Never use .nonPersistent() here.
        config.websiteDataStore = .default()
        config.setURLSchemeHandler(schemeHandler, forURLScheme: GameSchemeHandler.scheme)
        // WebAudio / media may start without a click or key press.
        config.mediaTypesRequiringUserActionForPlayback = []
        config.suppressesIncrementalRendering = true
        // Lets the game detect the desktop wrapper: navigator.userAgent.includes('ParkFriendsMac')
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
        config.applicationNameForUserAgent = "ParkFriendsMac/\(version)"
        config.preferences.isElementFullscreenEnabled = false   // the window owns full screen
        bridge.install(into: config.userContentController, blockContextMenu: !Self.isDebugBuild, muted: Self.launchMuted)

        let view = GameWebView(frame: NSRect(origin: .zero, size: GameWindow.defaultContentSize), configuration: config)
        view.autoresizingMask = [.width, .height]
        view.allowsMagnification = false
        view.allowsBackForwardNavigationGestures = false
        view.allowsLinkPreview = false
        view.allowsInspectMenu = Self.isDebugBuild
        view.navigationDelegate = self
        view.uiDelegate = self
        view.underPageBackgroundColor = .black
        // Don't flash white before the first frame (setDrawsBackground: is long-standing WKWebView API on macOS).
        if view.responds(to: NSSelectorFromString("setDrawsBackground:")) {
            view.setValue(false, forKey: "drawsBackground")
        }
        if #available(macOS 13.3, *) { view.isInspectable = Self.isDebugBuild }
        return view
    }

    /// `--mute` or PF_MUTE=1 launches with all game audio disabled. The self-test is always muted
    /// unless `--selftest-audio` is passed, so automated runs never make a sound.
    static let launchMuted: Bool = {
        let args = CommandLine.arguments
        if args.contains("--mute") || ProcessInfo.processInfo.environment["PF_MUTE"] == "1" { return true }
        return args.contains("--selftest") && !args.contains("--selftest-audio")
    }()

    func loadGame() {
        webView.load(URLRequest(url: GameSchemeHandler.startURL))
    }

    /// Bundled copy by default. Debug builds serve the live source folder (so Reload picks up edits
    /// without rebuilding), and PARKFRIENDS_GAME_DIR overrides both.
    static func resolveGameRoot() -> URL {
        let fm = FileManager.default
        func usable(_ path: String?) -> URL? {
            guard let path, !path.isEmpty else { return nil }
            let url = URL(fileURLWithPath: (path as NSString).expandingTildeInPath, isDirectory: true)
            return fm.fileExists(atPath: url.appendingPathComponent("index.html").path) ? url : nil
        }
        if let env = usable(ProcessInfo.processInfo.environment["PARKFRIENDS_GAME_DIR"]) { return env }
        if isDebugBuild, let live = usable(Bundle.main.object(forInfoDictionaryKey: "PFLiveGameDir") as? String) { return live }
        return Bundle.main.resourceURL!.appendingPathComponent("game", isDirectory: true)
    }

    // MARK: - WKNavigationDelegate / WKUIDelegate

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        window.makeFirstResponder(webView)
        if let f = onFirstLoad { onFirstLoad = nil; f() }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
        FileHandle.standardError.write(Data("[parkfriends] navigation failed: \(error)\n".utf8))
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        FileHandle.standardError.write(Data("[parkfriends] load failed: \(error)\n".utf8))
    }

    /// Stay on the game origin; anything else (a stray http link) opens in the default browser.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == GameSchemeHandler.scheme || url.scheme == "about" {
            decisionHandler(.allow)
        } else {
            if url.scheme == "http" || url.scheme == "https" { NSWorkspace.shared.open(url) }
            decisionHandler(.cancel)
        }
    }

    /// If the web content process dies (rare), bring the game back instead of showing a blank window.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        FileHandle.standardError.write(Data("[parkfriends] web content process terminated; reloading\n".utf8))
        loadGame()
    }

    /// window.open(): no popups.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        nil
    }

    // MARK: - menu

    @objc func reloadGame(_ sender: Any?) {
        webView.reloadFromOrigin()
    }

    @objc func showSavesFolder(_ sender: Any?) {
        let dir = bridge.savesDirectory
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        NSWorkspace.shared.activateFileViewerSelecting([dir])
    }

    private func makeMainMenu() -> NSMenu {
        let main = NSMenu()
        let appName = "Park Friends"

        let appMenu = NSMenu(title: appName)
        appMenu.addItem(withTitle: "About \(appName)", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide \(appName)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit \(appName)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        main.addItem(submenu: appMenu, title: appName)

        let viewMenu = NSMenu(title: "View")
        let fullScreen = viewMenu.addItem(withTitle: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fullScreen.keyEquivalentModifierMask = [.command, .control]
        if Self.isDebugBuild {
            viewMenu.addItem(.separator())
            let reload = viewMenu.addItem(withTitle: "Reload", action: #selector(reloadGame(_:)), keyEquivalent: "r")
            reload.target = self
            let saves = viewMenu.addItem(withTitle: "Show Saves Folder", action: #selector(showSavesFolder(_:)), keyEquivalent: "")
            saves.target = self
        }
        main.addItem(submenu: viewMenu, title: "View")

        let windowMenu = NSMenu(title: "Window")
        windowMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windowMenu.addItem(.separator())
        windowMenu.addItem(withTitle: "Bring All to Front", action: #selector(NSApplication.arrangeInFront(_:)), keyEquivalent: "")
        main.addItem(submenu: windowMenu, title: "Window")
        NSApp.windowsMenu = windowMenu

        return main
    }
}

extension AppDelegate: NSWindowDelegate {
    func windowDidBecomeKey(_ notification: Notification) {
        window.makeFirstResponder(webView)
    }
}

private extension NSMenu {
    func addItem(submenu: NSMenu, title: String) {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.submenu = submenu
        addItem(item)
    }
}
