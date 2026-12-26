// Small window around cutover.html. The page itself is the whole app.
import Cocoa
import WebKit

final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
  var win: NSWindow!, web: WKWebView!, tint: NSKeyValueObservation?
  func applicationDidFinishLaunching(_ n: Notification) {
    let page = Bundle.main.url(forResource: "cutover", withExtension: "html")!
    web = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
    web.navigationDelegate = self; web.uiDelegate = self
    win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    win.title = "Cutover"; win.titleVisibility = .hidden; win.titlebarAppearsTransparent = true; win.minSize = NSSize(width: 760, height: 520); win.contentView = web; win.center(); win.setFrameAutosaveName("main"); win.makeKeyAndOrderFront(nil)
    // Title bar takes the colour of the page, in light and dark
    tint = web.observe(\.underPageBackgroundColor, options: [.initial, .new]) { [weak self] w, _ in self?.win.backgroundColor = w.underPageBackgroundColor }
    web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    NSApp.activate(ignoringOtherApps: true)
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) {
    if a.shouldPerformDownload { d(.download); return }
    if a.targetFrame == nil { d(.allow); return }
    d(a.request.url?.isFileURL == true || a.request.url?.scheme == "about" ? .allow : .cancel)
  }
  // "Open ticket" goes to the normal browser
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
    if let u = a.request.url, ["http", "https"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) }
    return nil
  }
  func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome dl: WKDownload) { dl.delegate = self }
  func download(_ dl: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename f: String, completionHandler c: @escaping (URL?) -> Void) {
    let p = NSSavePanel(); p.nameFieldStringValue = f
    p.beginSheetModal(for: win) { ok in
      guard ok == .OK, let u = p.url else { c(nil); return }
      try? FileManager.default.removeItem(at: u); c(u)
    }
  }
  func webView(_ w: WKWebView, runOpenPanelWith o: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler c: @escaping ([URL]?) -> Void) {
    let p = NSOpenPanel(); p.allowsMultipleSelection = o.allowsMultipleSelection
    p.beginSheetModal(for: win) { c($0 == .OK ? p.urls : nil) }
  }
}
let app = NSApplication.shared, delegate = App()
let bar = NSMenu()
func menu(_ title: String, _ items: [(String, Selector, String)]) {
  let top = NSMenuItem(), m = NSMenu(title: title); items.forEach { m.addItem(withTitle: $0.0, action: $0.1, keyEquivalent: $0.2) }; top.submenu = m; bar.addItem(top)
}
menu("Cutover", [("Hide Cutover", #selector(NSApplication.hide(_:)), "h"), ("Quit Cutover", #selector(NSApplication.terminate(_:)), "q")])
menu("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
menu("Window", [("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "w")])
app.mainMenu = bar; app.delegate = delegate; app.setActivationPolicy(.regular); app.run()
