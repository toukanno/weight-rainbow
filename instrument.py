import sys
p='ios/App/App/AppDelegate.swift'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
r("        return true\n    }\n" if s.count("        return true\n    }\n")==1 else "        }\n        return true\n    }\n\n    private func enable",
  ("" if s.count("        return true\n    }\n")==1 else "        }\n")+"""        Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
            sceneLog("SCENECHECK state locked=%d cover=%d wants=%d", self.locked ? 1 : 0, self.cover.superview != nil ? 1 : 0, self.wantsEntry ? 1 : 0)
        }
        if ProcessInfo.processInfo.environment["SCENECHECK_UNLOCK"] != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 8) { sceneLog("SCENECHECK requestUnlock"); self.requestUnlock() }
        }
        return true
    }
"""+("" if s.count("        return true\n    }\n")==1 else "\n    private func enable"))
r("    func coverScreen() {\n","    func coverScreen() {\n        sceneLog(\"SCENECHECK coverScreen locked=%d\", locked ? 1 : 0)\n")
r("            let weight = app.pendingEntry\n","            let weight = app.pendingEntry\n            sceneLog(\"SCENECHECK entry consumed\")\n")
s+='''
func sceneLog(_ format: String, _ args: CVarArg...) {
    let line = String(format: "%.1f ", Date().timeIntervalSince1970) + String(format: format, arguments: args) + "\\n"
    let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("scenecheck.log")
    if let h = try? FileHandle(forWritingTo: url) { h.seekToEndOfFile(); h.write(line.data(using: .utf8)!); try? h.close() } else { try? line.write(to: url, atomically: true, encoding: .utf8) }
}
'''
open(p,'w').write(s)
import os
for p in ('ios/App/App/SceneDelegate.swift','ios/App/App/AppDelegate.swift'):
    if os.path.exists(p):
        s=open(p).read()
        if 'bouncesZoom = true\n' in s:
            s=s.replace("bouncesZoom = true\n","bouncesZoom = true\n        sceneLog(\"SCENECHECK zoom %f %@\", bridgeVC.webView?.scrollView.maximumZoomScale ?? -1, String(describing: type(of: bridgeVC)))\n",1)
            open(p,'w').write(s)
p='ios/App/App/public/index.html'; s=open(p).read()
s=s.replace('<head>','<head><script>localStorage.setItem("weightRainbow.settings",JSON.stringify({language:"ja"}));localStorage.setItem("weightRainbow.firstLaunchDone","1")</script>',1)
open(p,'w').write(s)
