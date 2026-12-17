import AppKit
import WebKit

/// The single game window: black, 16:9 by default, resizable down to 640x360, full-screen capable.
@MainActor
final class GameWindow: NSWindow {
    static let defaultContentSize = NSSize(width: 1280, height: 720)
    /// 16:9. At 405pt tall the game still picks a 2x pixel scale on non-retina displays and fills
    /// the window; below ~400pt it drops to 1x with black borders (retina is 3x either way).
    static let minimumContentSize = NSSize(width: 720, height: 405)

    convenience init() {
        self.init(contentRect: NSRect(origin: .zero, size: Self.defaultContentSize),
                  styleMask: [.titled, .closable, .miniaturizable, .resizable],
                  backing: .buffered, defer: false)
        title = "Park Friends"
        backgroundColor = .black
        appearance = NSAppearance(named: .darkAqua)   // dark title bar to match the game
        titlebarAppearsTransparent = true
        contentMinSize = Self.minimumContentSize
        collectionBehavior = [.fullScreenPrimary]
        tabbingMode = .disallowed
        isReleasedWhenClosed = false
        center()
        // Remembers size/position between launches (stored in this app's own defaults domain).
        setFrameAutosaveName("ParkFriendsGameWindow")
    }

    /// A game ignores most keys. Without this, every key the page does not preventDefault()
    /// (letters the game doesn't map, etc.) bubbles up the responder chain and plays the system beep.
    override func noResponder(for eventSelector: Selector) {
        if eventSelector == #selector(NSResponder.keyDown(with:)) { return }
        super.noResponder(for: eventSelector)
    }
}

/// WKWebView tuned for a game: no context menu, no magnification, keyboard focus, and app
/// shortcuts that always win over the page.
@MainActor
final class GameWebView: WKWebView {
    /// Debug builds keep "Inspect Element" in the right-click menu; release builds show no menu.
    var allowsInspectMenu = false

    override var acceptsFirstResponder: Bool { true }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {
        if allowsInspectMenu {
            menu.items.removeAll { $0.identifier?.rawValue != "WKMenuItemIdentifierInspectElement" }
        } else {
            menu.removeAllItems()
        }
        super.willOpenMenu(menu, with: event)
    }

    // Belt and braces on top of allowsMagnification = false.
    override func magnify(with event: NSEvent) {}
    override func smartMagnify(with event: NSEvent) {}

    /// WebKit offers Cmd-key combos to the page *before* the menu bar, and the game maps keys by
    /// `event.code` regardless of modifiers (Q = back, W = up, M = map), so Cmd+Q / Cmd+W / Cmd+M
    /// would be swallowed by preventDefault(). Route Cmd-combos to the menu bar only. The page never
    /// sees them at all, which also avoids stuck game buttons (macOS drops keyup while Cmd is held).
    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        if event.type == .keyDown, event.modifierFlags.contains(.command) {
            _ = NSApp.mainMenu?.performKeyEquivalent(with: event)
            return true
        }
        return super.performKeyEquivalent(with: event)
    }
}
