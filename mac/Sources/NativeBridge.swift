import Foundation
import WebKit

/// JS <-> Swift bridge.
///
/// `window.webkit.messageHandlers.save` (promise-returning, WKScriptMessageHandlerWithReply)
///   Optional native save storage, one file per key in
///   ~/Library/Application Support/Park Friends/Saves/<key>.json. The game does not need it
///   (localStorage persists in this wrapper, see README), but it is there for a native-first save
///   path, cloud sync later, and for a future Swift port to read the same files.
///
///     await webkit.messageHandlers.save.postMessage({ op: 'set', key: 'parkfriends.save.1', value: '...' }) // -> true
///     await webkit.messageHandlers.save.postMessage({ op: 'get', key: 'parkfriends.save.1' })              // -> string | null
///     await webkit.messageHandlers.save.postMessage({ op: 'remove', key: 'parkfriends.save.1' })           // -> true
///     await webkit.messageHandlers.save.postMessage({ op: 'list' })                                        // -> [keys]
///
///   Keys must match [A-Za-z0-9._-]{1,128}; values must be strings (JSON text).
///
/// `window.webkit.messageHandlers.log` (fire-and-forget)
///   Forwards uncaught errors, unhandled rejections and console.error/warn to stderr, so problems
///   are visible in a terminal / Console.app without opening Web Inspector.
@MainActor
final class NativeBridge: NSObject, WKScriptMessageHandlerWithReply, WKScriptMessageHandler {
    let savesDirectory: URL
    /// Errors reported by the page this session (the self-test reports them).
    private(set) var pageErrors: [String] = []

    init(savesDirectory: URL) {
        self.savesDirectory = savesDirectory
    }

    static func defaultSavesDirectory() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("Park Friends", isDirectory: true)
            .appendingPathComponent("Saves", isDirectory: true)
    }

    func install(into controller: WKUserContentController, blockContextMenu: Bool, muted: Bool) {
        controller.addScriptMessageHandler(self, contentWorld: .page, name: "save")
        controller.add(self, name: "log")
        if muted {
            controller.addUserScript(WKUserScript(source: Self.muteJS, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        controller.addUserScript(WKUserScript(source: Self.errorForwardingJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(WKUserScript(source: Self.desktopChromeJS(blockContextMenu: blockContextMenu, kickAudio: false), // no launch sound: audio starts on the first key press
                                              injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }

    // MARK: - save (with reply)

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor (Any?, String?) -> Void) {
        guard let body = message.body as? [String: Any], let op = body["op"] as? String else {
            replyHandler(nil, "save: expected { op, key?, value? }")
            return
        }
        do {
            switch op {
            case "list":
                replyHandler(try listKeys(), nil)
            case "get":
                let url = try fileURL(for: body["key"])
                replyHandler(FileManager.default.fileExists(atPath: url.path) ? try String(contentsOf: url, encoding: .utf8) : NSNull(), nil)
            case "set":
                guard let value = body["value"] as? String else { replyHandler(nil, "save.set: value must be a string"); return }
                let url = try fileURL(for: body["key"])
                try FileManager.default.createDirectory(at: savesDirectory, withIntermediateDirectories: true)
                try Data(value.utf8).write(to: url, options: .atomic)
                replyHandler(true, nil)
            case "remove":
                let url = try fileURL(for: body["key"])
                if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }
                replyHandler(true, nil)
            default:
                replyHandler(nil, "save: unknown op '\(op)'")
            }
        } catch {
            replyHandler(nil, "save.\(op): \(error.localizedDescription)")
        }
    }

    private func fileURL(for key: Any?) throws -> URL {
        guard let key = key as? String, !key.isEmpty, key.count <= 128,
              key.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "." || $0 == "_" || $0 == "-") }),
              !key.hasPrefix(".") else {
            throw NSError(domain: "ParkFriends", code: 1, userInfo: [NSLocalizedDescriptionKey: "invalid key"])
        }
        return savesDirectory.appendingPathComponent(key + ".json")
    }

    private func listKeys() throws -> [String] {
        guard FileManager.default.fileExists(atPath: savesDirectory.path) else { return [] }
        return try FileManager.default.contentsOfDirectory(atPath: savesDirectory.path)
            .filter { $0.hasSuffix(".json") }
            .map { String($0.dropLast(5)) }
            .sorted()
    }

    // MARK: - log (fire and forget)

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "log" else { return }
        let body = message.body as? [String: Any]
        let level = body?["level"] as? String ?? "log"
        let text = body?["msg"] as? String ?? String(describing: message.body)
        if level == "error" { pageErrors.append(text) }
        FileHandle.standardError.write(Data("[page \(level)] \(text)\n".utf8))
    }

    // MARK: - user scripts

    /// Document start, `--mute` / PF_MUTE=1 / self-test only: guaranteed silence. Removes the WebAudio
    /// constructors before any game code runs, so no AudioContext is created and the audio device is
    /// never opened (no music, sfx, or device start/stop clicks). The game already handles a missing
    /// AudioContext by turning audio off. Media elements are muted and their play() is a no-op.
    /// OfflineAudioContext is left alone: it renders to memory, never to a speaker.
    static let muteJS = """
    (() => {
      window.__PF_MUTE = true;
      for (const k of ['AudioContext', 'webkitAudioContext'])
        Object.defineProperty(window, k, { value: undefined, writable: true, configurable: true });
      const M = window.HTMLMediaElement && HTMLMediaElement.prototype;
      if (M) {
        M.play = function () { this.muted = true; return Promise.resolve(); };
        Object.defineProperty(M, 'autoplay', { get() { return false; }, set() {}, configurable: true });
      }
    })();
    """

    /// Document start: forward errors to native before any game code runs.
    static let errorForwardingJS = """
    (() => {
      const h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.log;
      if (!h) return;
      const post = (level, msg) => { try { h.postMessage({ level, msg: String(msg) }); } catch (_) {} };
      window.addEventListener('error', e => {
        const t = e.target;
        if (t && t !== window) post('error', 'failed to load ' + (t.src || t.href || t.tagName));
        else post('error', (e.message || 'error') + (e.filename ? ' @ ' + e.filename + ':' + e.lineno : ''));
      }, true);
      window.addEventListener('unhandledrejection', e => {
        const r = e.reason; post('error', 'unhandled rejection: ' + (r && (r.stack || r.message) || r));
      });
      for (const level of ['error', 'warn']) {
        const orig = console[level].bind(console);
        console[level] = (...a) => { post(level, a.map(x => x && x.stack ? x.stack : String(x)).join(' ')); orig(...a); };
      }
    })();
    """

    /// Document end: make the page behave like an app window, not a web page.
    static func desktopChromeJS(blockContextMenu: Bool, kickAudio: Bool) -> String {
        """
        (() => {
          const s = document.createElement('style');
          s.textContent = 'html, body { -webkit-user-select: none; user-select: none; -webkit-user-drag: none; ' +
            'overscroll-behavior: none; cursor: default; } canvas { -webkit-tap-highlight-color: transparent; }';
          (document.head || document.documentElement).appendChild(s);
          for (const ev of ['selectstart', 'dragstart'\(blockContextMenu ? ", 'contextmenu'" : "")])
            window.addEventListener(ev, e => e.preventDefault(), true);
          // Launching the app is the user's "first gesture". Web games (this one included) wait for a
          // keydown/pointerdown before creating their AudioContext; the wrapper allows audio without a
          // gesture, so fire one synthetic pointerdown once the game's modules have run and title
          // music starts immediately. It carries no position and the game only uses it to init audio.
          if (\(kickAudio)) {
            const kick = () => window.dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true }));
            if (document.readyState === 'complete') kick(); else window.addEventListener('load', kick, { once: true });
          }
        })();
        """
    }
}
