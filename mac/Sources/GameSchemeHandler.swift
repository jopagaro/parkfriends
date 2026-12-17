import Foundation
import UniformTypeIdentifiers
import WebKit

/// Serves the game folder over `parkfriends://app/<path>`.
///
/// Why not file://? WebKit refuses ES-module imports and fetch() from file:// URLs (opaque origin,
/// no CORS), and localStorage on file:// is unreliable. A custom scheme gives the page a real,
/// stable origin (`parkfriends://app`) that module loading, fetch, and localStorage all accept.
///
/// IMPORTANT: localStorage is keyed by origin. Never change `scheme` or `host` in a shipped build,
/// or every player's saves become invisible to the game.
@MainActor
final class GameSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "parkfriends"
    static let host = "app"
    static let startURL = URL(string: "\(scheme)://\(host)/index.html")!

    /// Directory that contains index.html.
    let root: URL
    /// Log every request to stderr (debug builds).
    var verbose = false
    /// Paths that 404'd this session (the self-test reports them).
    private(set) var missing: [String] = []
    private(set) var servedCount = 0

    init(root: URL) {
        self.root = root.standardizedFileURL.resolvingSymlinksInPath()
    }

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        guard url.host == Self.host else {
            respond(task, url: url, status: 404, body: Data("unknown host".utf8), mime: "text/plain; charset=utf-8")
            return
        }

        // Path only: query strings (?map=..., ?new) and fragments are for the game, not the file lookup.
        var path = url.path(percentEncoded: false)
        if path.isEmpty || path.hasSuffix("/") { path += "index.html" }
        let relative = String(path.drop(while: { $0 == "/" }))
        let file = root.appendingPathComponent(relative).standardizedFileURL.resolvingSymlinksInPath()

        // No escaping the game folder (../../ etc).
        guard file.path.hasPrefix(root.path + "/") else {
            respond(task, url: url, status: 403, body: Data("forbidden".utf8), mime: "text/plain; charset=utf-8")
            return
        }

        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: file.path, isDirectory: &isDir), !isDir.boolValue,
              let data = try? Data(contentsOf: file) else {
            missing.append(path)
            if verbose { FileHandle.standardError.write(Data("[scheme] 404 \(path)\n".utf8)) }
            respond(task, url: url, status: 404, body: Data("not found: \(path)".utf8), mime: "text/plain; charset=utf-8")
            return
        }

        servedCount += 1
        if verbose { FileHandle.standardError.write(Data("[scheme] 200 \(path) (\(data.count) B)\n".utf8)) }
        respond(task, url: url, status: 200, body: data, mime: Self.mimeType(forExtension: file.pathExtension))
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {
        // Responses are produced synchronously in start(), so there is never in-flight work to cancel.
    }

    private func respond(_ task: any WKURLSchemeTask, url: URL, status: Int, body: Data, mime: String) {
        let headers = [
            "Content-Type": mime,
            "Content-Length": String(body.count),
            // Always revalidate, so Reload (debug builds) picks up edited files.
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*",
        ]
        let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        task.didReceive(body)
        task.didFinish()
    }

    /// Explicit table for everything a web game ships; UTType as a fallback.
    /// `.js` MUST be a JavaScript MIME type or WebKit rejects it as a module script.
    static func mimeType(forExtension ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "map": return "application/json; charset=utf-8"
        case "txt", "md": return "text/plain; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif": return "image/gif"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "ico": return "image/x-icon"
        case "wav": return "audio/wav"
        case "ogg", "oga": return "audio/ogg"
        case "mp3": return "audio/mpeg"
        case "m4a": return "audio/mp4"
        case "flac": return "audio/flac"
        case "woff": return "font/woff"
        case "woff2": return "font/woff2"
        case "ttf": return "font/ttf"
        case "otf": return "font/otf"
        case "wasm": return "application/wasm"
        default:
            return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
