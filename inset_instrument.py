# Adds a once-a-second log of the insets to the app under test. Not part of the app.
import sys
root = sys.argv[1]
p = root + '/ios/App/App/SceneDelegate.swift'
s = open(p).read()
a = "        app?.sceneDidConnect(window)\n"
assert s.count(a) == 1
s = s.replace(a, a + "        insetCheck(window)\n")
s += '''
func insetLog(_ line: String) {
    let text = String(format: "%.2f ", Date().timeIntervalSince1970) + line + "\\n"
    let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("inset.log")
    if let h = try? FileHandle(forWritingTo: url) { h.seekToEndOfFile(); h.write(text.data(using: .utf8)!); try? h.close() } else { try? text.write(to: url, atomically: true, encoding: .utf8) }
}
func insetCheck(_ window: UIWindow?) {
    let env = ProcessInfo.processInfo.environment
    var n = 0
    Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { _ in
        guard let web = (window?.rootViewController as? CAPBridgeViewController)?.webView else { return insetLog("noweb") }
        n += 1
        let v = web.scrollView
        let native = "behavior=\\(v.contentInsetAdjustmentBehavior.rawValue) inset=\\(Int(v.contentInset.top)) adjusted=\\(Int(v.adjustedContentInset.top)),\\(Int(v.adjustedContentInset.bottom)) safe=\\(Int(web.safeAreaInsets.top)),\\(Int(web.safeAreaInsets.bottom)) offset=\\(Int(v.contentOffset.y)) height=\\(Int(v.contentSize.height)) bounds=\\(Int(v.bounds.width))x\\(Int(v.bounds.height))"
        web.evaluateJavaScript("document.readyState+' env='+parseInt(getComputedStyle(document.body).paddingTop)+','+parseInt(getComputedStyle(document.body).paddingBottom)+' first='+Math.round((document.querySelector('.app-shell')||document.body).getBoundingClientRect().top)+' inner='+innerHeight") { r, _ in
            insetLog("page=\\(r as? String ?? "none") \\(native)")
        }
        if n == 28, env["INSETCHECK_SCROLL"] != nil { web.evaluateJavaScript("scrollTo(0,300)") }
        if n == 28, env["INSETCHECK_END"] != nil { web.evaluateJavaScript("scrollTo(0,99999)") }
        if n == 28, env["INSETCHECK_LAND"] != nil, #available(iOS 16.0, *) {
            window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight))
        }
    }
}
'''
open(p, 'w').write(s)
p = root + '/ios/App/App/public/index.html'
s = open(p).read()
s = s.replace('<head>', '<head><script>localStorage.setItem("weightRainbow.settings",JSON.stringify({language:"ja"}));localStorage.setItem("weightRainbow.firstLaunchDone","1")</script>', 1)
open(p, 'w').write(s)
