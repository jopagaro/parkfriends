import AppKit

// Entry point. Plain AppKit (no storyboard / nib): one window hosting a WKWebView.
MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.regular)
    app.run()
}
