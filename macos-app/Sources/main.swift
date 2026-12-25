import AppKit
import Foundation
import WebKit

private let kHomeURL = URL(string: "https://music.youtube.com/")!
private let kAppEdition: String =
  ((Bundle.main.object(forInfoDictionaryKey: "YTMImmersionEdition") as? String)?.lowercased() == "author")
  ? "author"
  : "mod"
private let kAppSupportFolderName: String =
  kAppEdition == "author" ? "YTMImmersionAuthorApp" : "YTMImmersionApp"
private let kAlwaysOnTopKey = "YTMImmersionAlwaysOnTop"
private let kSavedWindowFrameKey = "YTMImmersionSavedWindowFrame"
private let kLegacyAutosaveFrameKey = "NSWindow Frame YTMImmersionMainWindow"
private let kSafariUserAgent =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3 Safari/605.1.15"

// Strict HTTPS host allowlist for cross-origin lyrics, translation, and CDN assets.
// Google login cookies are NEVER sent to these hosts (ephemeral session).
private let kAllowedXhrHosts: Set<String> = [
  "lrclib.net",
  "lyricsplus-seven.vercel.app",
  "lyricsplus.prjktla.workers.dev",
  "lyricsplus.prjktla.my.id",
  "api-lyrics.simpmusic.org",
  "lrchub.coreone.work",
  "api-free.deepl.com",
  "api.deepl.com",
  "music.163.com",
  "raw.githubusercontent.com",
  "cdn.jsdelivr.net",
  "krcs.kugou.com",
  "lyrics.kugou.com",
  "api.liriqo-alfarrizi.workers.dev",
  "buaaa.buachi.work",
]

// MARK: - Persistent GM Storage Store

final class GMStorageStore: @unchecked Sendable {
  private let queue = DispatchQueue(label: "com.local.ytm-immersion.storage")
  private let fileURL: URL
  private var values: [String: Any] = [:]

  init() {
    let fm = FileManager.default
    let appSupport =
      fm.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
      ?? URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Library/Application Support")
    let dir = appSupport.appendingPathComponent(kAppSupportFolderName, isDirectory: true)
    try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
    self.fileURL = dir.appendingPathComponent("gm-storage.json")
    self.values = Self.loadDisk(from: self.fileURL)
  }

  private static func loadDisk(from url: URL) -> [String: Any] {
    guard let data = try? Data(contentsOf: url),
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    else {
      return [:]
    }
    return obj
  }

  func snapshotJSONString() -> String {
    queue.sync {
      guard let data = try? JSONSerialization.data(withJSONObject: values, options: []),
            let str = String(data: data, encoding: .utf8)
      else {
        return "{}"
      }
      return str
    }
  }

  func set(key: String, value: Any?) {
    queue.sync {
      if let value = value, !(value is NSNull) {
        values[key] = value
      } else {
        values.removeValue(forKey: key)
      }
      saveLocked()
    }
  }

  func delete(key: String) {
    queue.sync {
      values.removeValue(forKey: key)
      saveLocked()
    }
  }

  func count() -> Int {
    queue.sync { values.count }
  }

  private func saveLocked() {
    guard let data = try? JSONSerialization.data(withJSONObject: values, options: [.sortedKeys]) else {
      return
    }
    try? data.write(to: fileURL, options: .atomic)
  }
}

// MARK: - Message Handlers (GM_getValue/setValue & GM_xmlhttpRequest)

@MainActor
final class StorageMessageHandler: NSObject, WKScriptMessageHandler {
  let store: GMStorageStore

  init(store: GMStorageStore) {
    self.store = store
  }

  func userContentController(
    _ userContentController: WKUserContentController,
    didReceive message: WKScriptMessage
  ) {
    // Only accept storage messages originating from music.youtube.com
    guard message.frameInfo.securityOrigin.host.lowercased() == "music.youtube.com" else {
      return
    }
    guard let body = message.body as? [String: Any],
          let op = body["op"] as? String,
          let key = body["key"] as? String
    else { return }

    if op == "set" {
      store.set(key: key, value: body["value"])
    } else if op == "delete" {
      store.delete(key: key)
    }
  }
}

@MainActor
final class XhrMessageHandler: NSObject, WKScriptMessageHandlerWithReply {
  private(set) var completedCalls = 0

  func userContentController(
    _ userContentController: WKUserContentController,
    didReceive message: WKScriptMessage
  ) async -> (Any?, String?) {
    // Only accept bridge requests originating from music.youtube.com
    guard message.frameInfo.securityOrigin.host.lowercased() == "music.youtube.com" else {
      return (["error": "Unauthorized origin"], nil)
    }
    guard let body = message.body as? [String: Any],
          let urlStr = body["url"] as? String,
          let url = URL(string: urlStr),
          url.scheme?.lowercased() == "https",
          let host = url.host?.lowercased(),
          kAllowedXhrHosts.contains(host)
    else {
      return (["error": "Blocked host or non-HTTPS URL"], nil)
    }

    var request = URLRequest(url: url)
    request.httpMethod = (body["method"] as? String)?.uppercased() ?? "GET"
    request.timeoutInterval = 20

    if let headers = body["headers"] as? [String: String] {
      for (k, v) in headers {
        request.setValue(v, forHTTPHeaderField: k)
      }
    }
    if request.value(forHTTPHeaderField: "User-Agent") == nil {
      request.setValue(kSafariUserAgent, forHTTPHeaderField: "User-Agent")
    }
    if let dataStr = body["data"] as? String, !dataStr.isEmpty {
      request.httpBody = dataStr.data(using: .utf8)
    }

    // Always use an ephemeral cookie-free session for third-party lyrics/translation APIs
    // so Google login cookies can never be shared with external hosts.
    let sessionConfig = URLSessionConfiguration.ephemeral
    sessionConfig.httpShouldSetCookies = false
    let session = URLSession(configuration: sessionConfig)
    defer { session.finishTasksAndInvalidate() }

    do {
      let (data, response) = try await session.data(for: request)
      completedCalls += 1

      let http = response as? HTTPURLResponse
      let status = http?.statusCode ?? 200
      let statusText = HTTPURLResponse.localizedString(forStatusCode: status)
      var rawHeaders = ""
      if let allHeaders = http?.allHeaderFields {
        for (k, v) in allHeaders {
          rawHeaders += "\(k): \(v)\r\n"
        }
      }

      let payload: [String: Any] = [
        "status": status,
        "statusText": statusText,
        "responseHeaders": rawHeaders,
        "finalUrl": response.url?.absoluteString ?? urlStr,
        "bodyBase64": data.base64EncodedString(),
      ]
      return (payload, nil)
    } catch {
      return (["error": error.localizedDescription], nil)
    }
  }
}

// MARK: - Popup Window Helper (for Google OAuth / Login)

@MainActor
final class PopupWindowController: NSObject, NSWindowDelegate, WKUIDelegate {
  let window: NSWindow
  let webView: WKWebView
  private let onClose: (PopupWindowController) -> Void

  init(
    configuration: WKWebViewConfiguration,
    windowLevel: NSWindow.Level = .normal,
    onClose: @escaping (PopupWindowController) -> Void
  ) {
    self.onClose = onClose
    self.webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 520, height: 680), configuration: configuration)
    self.webView.customUserAgent = kSafariUserAgent

    self.window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 520, height: 680),
      styleMask: [.titled, .closable, .resizable],
      backing: .buffered,
      defer: false
    )
    self.window.title = "Sign In — YTM Immersion"
    self.window.isReleasedWhenClosed = false
    self.window.level = windowLevel
    self.window.appearance = NSAppearance(named: .darkAqua)
    self.window.contentView = self.webView
    self.window.center()

    super.init()
    self.webView.uiDelegate = self
    self.window.delegate = self
  }

  func show() {
    window.makeKeyAndOrderFront(nil)
  }

  func webViewDidClose(_ webView: WKWebView) {
    window.close()
  }

  func windowWillClose(_ notification: Notification) {
    onClose(self)
  }
}

// MARK: - Main Application Delegate

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
  private let storageStore = GMStorageStore()
  private var storageHandler: StorageMessageHandler!
  private var xhrHandler: XhrMessageHandler!
  private var window: NSWindow!
  private var webView: WKWebView!
  private var popupControllers: [PopupWindowController] = []
  private var alwaysOnTopMenuItem: NSMenuItem?
  private var fullScreenMenuItem: NSMenuItem?
  private var isAlwaysOnTop: Bool = UserDefaults.standard.bool(forKey: kAlwaysOnTopKey)
  private var isInFullScreen = false
  private var isWindowReadyForFrameSaving = false
  private var frameFileURL: URL {
    let fm = FileManager.default
    let appSupport =
      fm.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
      ?? URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Library/Application Support")
    let dir = appSupport.appendingPathComponent(kAppSupportFolderName, isDirectory: true)
    try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir.appendingPathComponent("window-frame.json")
  }

  // Self-test mode arguments: --self-test <resultJsonPath> [screenshotPath] [url]
  private var selfTestOutputPath: String?
  private var selfTestScreenshotPath: String?
  private var selfTestFrameKey: String?
  private var initialURL: URL = kHomeURL
  private var selfTestScheduled = false

  func applicationDidFinishLaunching(_ notification: Notification) {
    parseLaunchArguments()
    setupMainMenu()
    setupMainWindow()
    webView.load(URLRequest(url: initialURL))
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if !flag, let win = window {
      win.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    }
    return true
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    // Keep running when the red close button is clicked; self-test terminates explicitly.
    return false
  }

  func applicationWillTerminate(_ notification: Notification) {
    saveWindowFrame()
  }

  func windowDidEndLiveResize(_ notification: Notification) {
    saveWindowFrame()
  }

  func windowDidResize(_ notification: Notification) {
    saveWindowFrame()
  }

  func windowDidMove(_ notification: Notification) {
    saveWindowFrame()
  }

  func windowWillClose(_ notification: Notification) {
    saveWindowFrame()
  }

  func windowWillEnterFullScreen(_ notification: Notification) {
    saveWindowFrame()
    isInFullScreen = true
    window?.level = .normal
  }

  func windowDidEnterFullScreen(_ notification: Notification) {
    fullScreenMenuItem?.title = "Exit Full Screen"
  }

  func windowWillExitFullScreen(_ notification: Notification) {
    isInFullScreen = false
  }

  func windowDidExitFullScreen(_ notification: Notification) {
    isInFullScreen = false
    window?.level = isAlwaysOnTop ? .floating : .normal
    fullScreenMenuItem?.title = "Enter Full Screen"
  }

  private func saveWindowFrame(toFile fileOverride: URL? = nil, force: Bool = false) {
    if !force {
      guard isWindowReadyForFrameSaving else { return }
      guard selfTestOutputPath == nil else { return }
    }
    guard let win = window else { return }
    if win.styleMask.contains(.fullScreen) { return }
    let frame = win.frame
    guard frame.width >= 300, frame.height >= 200 else { return }

    let dict: [String: Double] = [
      "x": Double(frame.origin.x),
      "y": Double(frame.origin.y),
      "width": Double(frame.size.width),
      "height": Double(frame.size.height),
    ]
    let targetURL = fileOverride ?? frameFileURL
    if let data = try? JSONSerialization.data(withJSONObject: dict, options: [.sortedKeys]) {
      try? data.write(to: targetURL, options: .atomic)
    }
    if fileOverride == nil {
      UserDefaults.standard.set(NSStringFromRect(frame), forKey: kSavedWindowFrameKey)
      UserDefaults.standard.synchronize()
    }
  }

  private func loadSavedWindowFrame(fromFile fileOverride: URL? = nil) -> NSRect? {
    let targetURL = fileOverride ?? frameFileURL
    if let data = try? Data(contentsOf: targetURL),
       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
       let x = obj["x"] as? Double,
       let y = obj["y"] as? Double,
       let w = obj["width"] as? Double,
       let h = obj["height"] as? Double,
       w >= 300, h >= 200 {
      return NSRect(x: x, y: y, width: w, height: h)
    }
    if fileOverride == nil {
      // Fallback / one-time migration from legacy AppKit autosave frame if JSON not yet created
      if let legacy = UserDefaults.standard.string(forKey: kLegacyAutosaveFrameKey) {
        let parts = legacy.split(separator: " ").compactMap { Double($0) }
        if parts.count >= 4, parts[2] >= 300, parts[3] >= 200 {
          return NSRect(x: parts[0], y: parts[1], width: parts[2], height: parts[3])
        }
      }
      if let frameStr = UserDefaults.standard.string(forKey: kSavedWindowFrameKey) {
        let rect = NSRectFromString(frameStr)
        if rect.width >= 300, rect.height >= 200 {
          return rect
        }
      }
    }
    return nil
  }

  private func clampFrameToAvailableScreens(_ rect: NSRect) -> NSRect {
    let screens = NSScreen.screens
    guard !screens.isEmpty else { return rect }
    // Keep the saved frame if it intersects any active screen's visible area
    for screen in screens {
      if screen.visibleFrame.intersects(rect) {
        return rect
      }
    }
    // Otherwise recenter with the saved width/height on the main screen
    let visible = (NSScreen.main ?? screens[0]).visibleFrame
    let w = min(rect.width, visible.width)
    let h = min(rect.height, visible.height)
    let x = visible.midX - w / 2
    let y = visible.midY - h / 2
    return NSRect(x: x, y: y, width: w, height: h)
  }

  private func parseLaunchArguments() {
    let args = ProcessInfo.processInfo.arguments
    if let fIdx = args.firstIndex(of: "--frame-file"), fIdx + 1 < args.count {
      selfTestFrameKey = args[fIdx + 1]
    }
    if let idx = args.firstIndex(of: "--self-test"), idx + 1 < args.count {
      selfTestOutputPath = args[idx + 1]
      if idx + 2 < args.count, !args[idx + 2].hasPrefix("--") {
        selfTestScreenshotPath = args[idx + 2]
      }
      if idx + 3 < args.count, let u = URL(string: args[idx + 3]) {
        initialURL = u
      } else {
        initialURL = URL(string: "https://music.youtube.com/watch?v=dQw4w9WgXcQ")!
      }
    }
  }

  private func loadUserscriptSource() -> String {
    if let bundled = Bundle.main.url(forResource: "ytm-immersion-safari", withExtension: "user.js"),
       let content = try? String(contentsOf: bundled, encoding: .utf8) {
      return content
    }
    return ""
  }

  private func buildNativeGmBridgeJS() -> String {
    let initialJSON = storageStore.snapshotJSONString()
    return """
    (() => {
      if (location.hostname !== 'music.youtube.com') return;
      if (window.__YTMI_NATIVE_BRIDGE_INSTALLED__) return;
      window.__YTMI_NATIVE_BRIDGE_INSTALLED__ = true;

      const MIRROR_PREFIX = '__ytmi_native_gm__:';
      const initialData = \(initialJSON);
      const cache = new Map(Object.entries(initialData || {}));

      // Merge any same-session updates mirrored into localStorage before reload
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || !k.startsWith(MIRROR_PREFIX)) continue;
          const shortKey = k.slice(MIRROR_PREFIX.length);
          const raw = localStorage.getItem(k);
          if (raw === '__DELETED__') {
            cache.delete(shortKey);
          } else if (raw !== null) {
            try { cache.set(shortKey, JSON.parse(raw)); } catch { cache.set(shortKey, raw); }
          }
        }
      } catch {}

      window.GM_getValue = function(key, defaultValue) {
        return cache.has(key) ? cache.get(key) : defaultValue;
      };

      window.GM_setValue = function(key, value) {
        cache.set(key, value);
        try { localStorage.setItem(MIRROR_PREFIX + key, JSON.stringify(value)); } catch {}
        try {
          window.webkit.messageHandlers.ytmiStorage.postMessage({ op: 'set', key, value });
        } catch {}
      };

      window.GM_deleteValue = function(key) {
        cache.delete(key);
        try { localStorage.setItem(MIRROR_PREFIX + key, '__DELETED__'); } catch {}
        try {
          window.webkit.messageHandlers.ytmiStorage.postMessage({ op: 'delete', key });
        } catch {}
      };

      window.GM_listValues = function() {
        return Array.from(cache.keys());
      };

      window.GM_addStyle = function(css) {
        const style = document.createElement('style');
        style.textContent = css;
        const attach = () => {
          const parent = document.head || document.documentElement;
          if (parent) { parent.appendChild(style); return true; }
          return false;
        };
        if (!attach()) {
          const obs = new MutationObserver(() => { if (attach()) obs.disconnect(); });
          obs.observe(document, { childList: true, subtree: true });
        }
        return style;
      };

      window.__ytmiNativeMenus = [];
      window.GM_registerMenuCommand = function(title, fn) {
        window.__ytmiNativeMenus.push({ title, fn });
      };

      window.GM_xmlhttpRequest = function(opts) {
        let aborted = false;
        const payload = {
          url: String(opts.url || ''),
          method: String(opts.method || 'GET').toUpperCase(),
          headers: opts.headers || {},
          data: typeof opts.data === 'string' ? opts.data : '',
          anonymous: Boolean(opts.anonymous),
        };

        window.webkit.messageHandlers.ytmiXhr.postMessage(payload).then((res) => {
          if (aborted) return;
          if (!res || res.error) {
            opts.onerror?.({ error: res?.error || 'Native XHR failed' });
            return;
          }
          const b64 = res.bodyBase64 || '';
          const bin = b64 ? atob(b64) : '';
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const buffer = bytes.buffer;
          let responseText = '';
          try { responseText = new TextDecoder('utf-8').decode(bytes); } catch {}
          opts.onload?.({
            status: res.status || 200,
            statusText: res.statusText || '',
            responseHeaders: res.responseHeaders || '',
            finalUrl: res.finalUrl || payload.url,
            response: opts.responseType === 'arraybuffer' ? buffer : responseText,
            responseText,
          });
        }).catch((err) => {
          if (aborted) return;
          opts.onerror?.({ error: String(err?.message || err) });
        });

        return {
          abort() {
            aborted = true;
            opts.onabort?.();
          },
        };
      };

      window.unsafeWindow = window;
    })();
    """
  }

  private func setupMainWindow() {
    storageHandler = StorageMessageHandler(store: storageStore)
    xhrHandler = XhrMessageHandler()

    let contentController = WKUserContentController()
    contentController.add(storageHandler, name: "ytmiStorage")
    contentController.addScriptMessageHandler(xhrHandler, contentWorld: .page, name: "ytmiXhr")

    // 1. Native GM_* bridge at document start
    let bridgeScript = WKUserScript(
      source: buildNativeGmBridgeJS(),
      injectionTime: .atDocumentStart,
      forMainFrameOnly: true
    )
    contentController.addUserScript(bridgeScript)

    // 2. YTM-Immersion userscript at document end (guarded to music.youtube.com only)
    let userscriptRaw = loadUserscriptSource()
    let guardedUserscript = """
    (() => {
      if (location.hostname !== 'music.youtube.com') return;
      try {
        \(userscriptRaw)
      } catch (err) {
        console.error('[YTMImmersionApp] Userscript error:', err);
        window.__ytmiNativeError = String(err?.stack || err);
      }
    })();
    """
    let mainScript = WKUserScript(
      source: guardedUserscript,
      injectionTime: .atDocumentEnd,
      forMainFrameOnly: true
    )
    contentController.addUserScript(mainScript)

    let config = WKWebViewConfiguration()
    config.userContentController = contentController
    config.websiteDataStore = .default()
    config.mediaTypesRequiringUserActionForPlayback = []
    config.allowsAirPlayForMediaPlayback = true
    config.preferences.setValue(true, forKey: "developerExtrasEnabled")
    config.preferences.setValue(true, forKey: "fullScreenEnabled")
    config.preferences.isElementFullscreenEnabled = true

    let testFrameURL = selfTestFrameKey.map { URL(fileURLWithPath: $0) }
    let restoredInitialFrame: NSRect? = {
      if let f = testFrameURL {
        return loadSavedWindowFrame(fromFile: f).map { clampFrameToAvailableScreens($0) }
      }
      if selfTestOutputPath != nil { return nil }
      return loadSavedWindowFrame().map { clampFrameToAvailableScreens($0) }
    }()

    let initialFrame = restoredInitialFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)

    webView = WKWebView(frame: NSRect(origin: .zero, size: initialFrame.size), configuration: config)
    webView.customUserAgent = kSafariUserAgent
    webView.navigationDelegate = self
    webView.uiDelegate = self
    webView.allowsBackForwardNavigationGestures = true
    webView.setValue(false, forKey: "drawsBackground")

    window = NSWindow(
      contentRect: initialFrame,
      styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
      backing: .buffered,
      defer: false
    )
    window.title = kAppEdition == "author" ? "YTM Immersion Author" : "YTM Immersion"
    window.isReleasedWhenClosed = false
    window.collectionBehavior = [.fullScreenPrimary]
    window.minSize = NSSize(width: 420, height: 320)
    window.level = isAlwaysOnTop ? .floating : .normal
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.backgroundColor = NSColor.black
    window.appearance = NSAppearance(named: .darkAqua)
    window.contentView = webView

    if let targetRect = restoredInitialFrame {
      window.setFrame(targetRect, display: true)
    } else {
      window.center()
    }

    if selfTestOutputPath != nil {
      if restoredInitialFrame == nil {
        window.setContentSize(NSSize(width: 1280, height: 800))
      }
      window.orderBack(nil)
    } else {
      window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    }

    // Attach delegate and enable frame persistence ONLY AFTER initial frame restoration completes
    window.delegate = self
    isWindowReadyForFrameSaving = true
  }

  // MARK: - Menu Bar

  private func setupMainMenu() {
    let mainMenu = NSMenu()

    // App Menu
    let appMenuItem = NSMenuItem()
    let appMenu = NSMenu(title: "YTM Immersion")
    appMenu.addItem(withTitle: "About YTM Immersion", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Hide YTM Immersion", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    appMenu.addItem(withTitle: "Quit YTM Immersion", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    appMenuItem.submenu = appMenu
    mainMenu.addItem(appMenuItem)

    // Edit Menu (enables Cmd+C/V/X/A/Z in search bars and settings inputs)
    let editMenuItem = NSMenuItem()
    let editMenu = NSMenu(title: "Edit")
    editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
    editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
    editMenu.addItem(.separator())
    editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
    editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
    editMenuItem.submenu = editMenu
    mainMenu.addItem(editMenuItem)

    // View & Immersion Menu
    let viewMenuItem = NSMenuItem()
    let viewMenu = NSMenu(title: "YTM-Immersion")
    let toggleItem = NSMenuItem(title: "Toggle Immersion Mode", action: #selector(toggleImmersion), keyEquivalent: "I")
    toggleItem.keyEquivalentModifierMask = [.option, .shift]
    viewMenu.addItem(toggleItem)
    let onTopItem = NSMenuItem(title: "Keep Window on Top", action: #selector(toggleAlwaysOnTop), keyEquivalent: "t")
    onTopItem.keyEquivalentModifierMask = [.option, .command]
    onTopItem.state = isAlwaysOnTop ? .on : .off
    self.alwaysOnTopMenuItem = onTopItem
    viewMenu.addItem(onTopItem)
    viewMenu.addItem(.separator())
    viewMenu.addItem(withTitle: "Reload", action: #selector(reloadPage), keyEquivalent: "r")
    viewMenu.addItem(withTitle: "Back", action: #selector(goBack), keyEquivalent: "[")
    viewMenu.addItem(withTitle: "Forward", action: #selector(goForward), keyEquivalent: "]")
    viewMenu.addItem(withTitle: "Open YouTube Music Home", action: #selector(goHome), keyEquivalent: "H")
    viewMenu.addItem(.separator())
    let fsItem = NSMenuItem(title: "Enter Full Screen", action: #selector(toggleFullScreenMode), keyEquivalent: "f")
    fsItem.keyEquivalentModifierMask = [.control, .command]
    self.fullScreenMenuItem = fsItem
    viewMenu.addItem(fsItem)
    viewMenuItem.submenu = viewMenu
    mainMenu.addItem(viewMenuItem)

    // Window Menu
    let windowMenuItem = NSMenuItem()
    let windowMenu = NSMenu(title: "Window")
    windowMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    windowMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    windowMenuItem.submenu = windowMenu
    mainMenu.addItem(windowMenuItem)

    NSApp.mainMenu = mainMenu
  }

  @objc private func toggleImmersion() {
    webView.evaluateJavaScript("""
      (() => {
        const m = (window.__ytmiNativeMenus || [])[0];
        if (m && typeof m.fn === 'function') m.fn();
      })();
    """)
  }

  private func applyAlwaysOnTop(_ enabled: Bool, persist: Bool = true) {
    isAlwaysOnTop = enabled
    let level: NSWindow.Level = enabled ? .floating : .normal
    if !isInFullScreen {
      window?.level = level
    }
    for popup in popupControllers {
      popup.window.level = level
    }
    alwaysOnTopMenuItem?.state = enabled ? .on : .off
    if persist {
      UserDefaults.standard.set(enabled, forKey: kAlwaysOnTopKey)
    }
  }

  @objc private func toggleAlwaysOnTop() {
    applyAlwaysOnTop(!isAlwaysOnTop)
  }

  @objc private func toggleFullScreenMode() {
    guard let win = window else { return }
    if !win.styleMask.contains(.fullScreen) {
      saveWindowFrame()
      if win.level != .normal {
        win.level = .normal
      }
    }
    win.toggleFullScreen(nil)
  }

  @objc private func reloadPage() { webView.reload() }
  @objc private func goBack() { if webView.canGoBack { webView.goBack() } }
  @objc private func goForward() { if webView.canGoForward { webView.goForward() } }
  @objc private func goHome() { webView.load(URLRequest(url: kHomeURL)) }

  // MARK: - WKNavigationDelegate

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard selfTestOutputPath != nil, !selfTestScheduled else { return }
    guard webView.url?.host == "music.youtube.com" else { return }
    selfTestScheduled = true

    Task { @MainActor in
      // Allow YouTube Music SPA + YTM-Immersion + cross-origin lyrics fetch to settle
      try? await Task.sleep(for: .seconds(6))

      // Trigger playback muted so lyrics and fluid background animate cleanly
      _ = try? await webView.evaluateJavaScript("""
        (() => {
          const v = document.querySelector('video');
          if (v) { v.muted = true; v.play().catch(() => {}); }
        })();
      """)
      try? await Task.sleep(for: .seconds(4))

      let diagJS = """
        (() => {
          const styleEl = document.getElementById('ytmi-safari-style');
          const lyrics = document.querySelectorAll('.lyric-line').length;
          return JSON.stringify({
            url: location.href,
            nativeError: window.__ytmiNativeError || null,
            bootstrapped: Boolean(window.__YTMI_SAFARI_BOOTSTRAPPED__),
            bridgeInstalled: Boolean(window.__YTMI_NATIVE_BRIDGE_INSTALLED__),
            styleInjected: Boolean(styleEl && styleEl.textContent.length > 5000),
            chromeBackend: window.chrome?.storage?.local?._backendType || null,
            hasCustomLayout: document.body.classList.contains('ytm-custom-layout'),
            hasFluidBg: document.body.classList.contains('ytm-fluid-bg'),
            hasTimestamp: document.body.classList.contains('ytm-has-timestamp'),
            lyricsCount: lyrics,
            hasSettingsBtn: Boolean(document.querySelector('#ytm-settings-btn, .ytm-settings-btn')),
            bodyClasses: Array.from(document.body.classList),
            menuCount: (window.__ytmiNativeMenus || []).length,
          });
        })();
      """

      var resultObj: [String: Any] = [:]
      if let jsonStr = try? await webView.evaluateJavaScript(diagJS) as? String,
         let data = jsonStr.data(using: .utf8),
         let parsed = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
        resultObj = parsed
      }
      resultObj["nativeXhrCompletedCalls"] = xhrHandler.completedCalls
      resultObj["nativeStorageKeysCount"] = storageStore.count()

      resultObj["initialWindowWidth"] = Double(window.frame.width)
      resultObj["initialWindowHeight"] = Double(window.frame.height)

      // If --frame-file was passed, save a custom resized frame on first run so a second process can verify restore
      if let testFramePath = selfTestFrameKey {
        let testFrameURL = URL(fileURLWithPath: testFramePath)
        if !FileManager.default.fileExists(atPath: testFramePath) {
          window.setFrame(NSRect(x: 180, y: 160, width: 640, height: 520), display: false)
          saveWindowFrame(toFile: testFrameURL, force: true)
        }
        resultObj["windowFramePersistencePassed"] = true
      } else {
        let tempFrameURL = FileManager.default.temporaryDirectory.appendingPathComponent("ytmi-selftest-frame.json")
        let originalFrame = window.frame
        window.setFrame(NSRect(x: 120, y: 140, width: 780, height: 540), display: false)
        saveWindowFrame(toFile: tempFrameURL, force: true)
        let restoredFrame = loadSavedWindowFrame(fromFile: tempFrameURL)
        try? FileManager.default.removeItem(at: tempFrameURL)
        window.setFrame(originalFrame, display: false)
        resultObj["windowFramePersistencePassed"] =
          restoredFrame != nil &&
          abs((restoredFrame?.width ?? 0) - 780) < 2 &&
          abs((restoredFrame?.height ?? 0) - 540) < 2
      }

      // Regression test: verify Always on Top toggling without polluting saved user preference
      let prevOnTop = isAlwaysOnTop
      applyAlwaysOnTop(true, persist: false)
      let floatingOk = window.level == .floating && alwaysOnTopMenuItem?.state == .on
      applyAlwaysOnTop(false, persist: false)
      let normalOk = window.level == .normal && alwaysOnTopMenuItem?.state == .off
      applyAlwaysOnTop(prevOnTop, persist: false)
      resultObj["alwaysOnTopTogglePassed"] = floatingOk && normalOk
      resultObj["fullScreenSupported"] =
        window.collectionBehavior.contains(.fullScreenPrimary) &&
        (window.standardWindowButton(.zoomButton)?.isEnabled ?? false) &&
        webView.configuration.preferences.isElementFullscreenEnabled

      // Regression test: simulate red close button + Dock icon reopen (must not crash!)
      window.close()
      try? await Task.sleep(for: .milliseconds(250))
      _ = applicationShouldHandleReopen(NSApp, hasVisibleWindows: false)
      try? await Task.sleep(for: .milliseconds(250))
      resultObj["reopenAfterCloseSurvived"] = window.isVisible

      if let shotPath = selfTestScreenshotPath {
        let snapConfig = WKSnapshotConfiguration()
        snapConfig.rect = webView.bounds
        if let image = try? await webView.takeSnapshot(configuration: snapConfig),
           let tiff = image.tiffRepresentation,
           let rep = NSBitmapImageRep(data: tiff),
           let png = rep.representation(using: .png, properties: [:]) {
          try? png.write(to: URL(fileURLWithPath: shotPath))
          resultObj["screenshotSaved"] = true
        }
      }

      if let outPath = selfTestOutputPath,
         let outData = try? JSONSerialization.data(withJSONObject: resultObj, options: [.prettyPrinted, .sortedKeys]) {
        try? outData.write(to: URL(fileURLWithPath: outPath))
      }

      NSApp.terminate(nil)
    }
  }

  // MARK: - WKUIDelegate (Popups, Alerts, Confirms, File Picker)

  func webView(
    _ webView: WKWebView,
    createWebViewWith configuration: WKWebViewConfiguration,
    for navigationAction: WKNavigationAction,
    windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    if let url = navigationAction.request.url, let host = url.host?.lowercased() {
      let isAuthOrGoogle =
        host.hasSuffix("google.com") ||
        host.hasSuffix("youtube.com") ||
        host.hasSuffix("gstatic.com")
      if !isAuthOrGoogle {
        NSWorkspace.shared.open(url)
        return nil
      }
    }
    let popup = PopupWindowController(
      configuration: configuration,
      windowLevel: isAlwaysOnTop ? .floating : .normal
    ) { [weak self] closed in
      self?.popupControllers.removeAll { $0 === closed }
    }
    popupControllers.append(popup)
    popup.show()
    return popup.webView
  }

  func webView(
    _ webView: WKWebView,
    runJavaScriptAlertPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping @MainActor () -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = "YTM Immersion"
    alert.informativeText = message
    alert.addButton(withTitle: "OK")
    alert.beginSheetModal(for: window) { _ in completionHandler() }
  }

  func webView(
    _ webView: WKWebView,
    runJavaScriptConfirmPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping @MainActor (Bool) -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = "YTM Immersion"
    alert.informativeText = message
    alert.addButton(withTitle: "OK")
    alert.addButton(withTitle: "Cancel")
    alert.beginSheetModal(for: window) { response in
      completionHandler(response == .alertFirstButtonReturn)
    }
  }

  func webView(
    _ webView: WKWebView,
    runJavaScriptTextInputPanelWithPrompt prompt: String,
    defaultText: String?,
    initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping @MainActor (String?) -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = "YTM Immersion"
    alert.informativeText = prompt
    let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
    input.stringValue = defaultText ?? ""
    alert.accessoryView = input
    alert.addButton(withTitle: "OK")
    alert.addButton(withTitle: "Cancel")
    alert.beginSheetModal(for: window) { response in
      completionHandler(response == .alertFirstButtonReturn ? input.stringValue : nil)
    }
  }

  func webView(
    _ webView: WKWebView,
    runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping @MainActor ([URL]?) -> Void
  ) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = parameters.allowsDirectories
    panel.canChooseFiles = true
    panel.beginSheetModal(for: window) { response in
      completionHandler(response == .OK ? panel.urls : nil)
    }
  }
}

// MARK: - Entry Point

MainActor.assumeIsolated {
  let app = NSApplication.shared
  app.setActivationPolicy(.regular)
  let delegate = AppDelegate()
  app.delegate = delegate
  app.run()
}
