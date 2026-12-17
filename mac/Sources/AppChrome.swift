import AppKit

/// Menu bar and About panel. Kept free of AppDelegate state, so tools/webkit_snapshot.swift can
/// build and inspect them headlessly (`--menu-check`) without launching the app.
@MainActor
enum AppChrome {
    static let appName = "Park Friends"

    /// `handler` receives showAbout: / reloadGame: / showSavesFolder: (the AppDelegate).
    static func makeMainMenu(handler: AnyObject?, debug: Bool) -> NSMenu {
        let main = NSMenu()

        let appMenu = NSMenu(title: appName)
        let about = appMenu.addItem(withTitle: "About \(appName)", action: NSSelectorFromString("showAbout:"), keyEquivalent: "")
        about.target = handler
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide \(appName)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit \(appName)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        main.addItem(submenu: appMenu, title: appName)

        let viewMenu = NSMenu(title: "View")
        // NSWindow retitles this "Enter Full Screen" / "Exit Full Screen" as the state changes.
        // On current macOS, AppKit also adds the system Globe+F item and keeps this Ctrl+Cmd+F one
        // as a hidden key equivalent; both work.
        let fullScreen = viewMenu.addItem(withTitle: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fullScreen.keyEquivalentModifierMask = [.command, .control]
        if debug {
            viewMenu.addItem(.separator())
            let reload = viewMenu.addItem(withTitle: "Reload", action: NSSelectorFromString("reloadGame:"), keyEquivalent: "r")
            reload.target = handler
            let saves = viewMenu.addItem(withTitle: "Show Saves Folder", action: NSSelectorFromString("showSavesFolder:"), keyEquivalent: "")
            saves.target = handler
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

    /// Options for NSApp.orderFrontStandardAboutPanel(options:): name, version (build), credits.
    /// The icon comes from the bundle (AppIcon.icns).
    static func aboutOptions(bundle: Bundle = .main) -> [NSApplication.AboutPanelOptionKey: Any] {
        let info = bundle.infoDictionary ?? [:]
        let version = info["CFBundleShortVersionString"] as? String ?? "0"
        let build = info["CFBundleVersion"] as? String ?? "0"
        let para = NSMutableParagraphStyle()
        para.alignment = .center
        let credits = NSAttributedString(string: "A Bellwether Park Production", attributes: [
            .font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize),
            .foregroundColor: NSColor.secondaryLabelColor,
            .paragraphStyle: para,
        ])
        return [
            .applicationName: appName,
            .applicationVersion: version,
            .version: "Build \(build)",
            .credits: credits,
        ]
    }
}

extension NSMenu {
    func addItem(submenu: NSMenu, title: String) {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.submenu = submenu
        addItem(item)
    }
}
