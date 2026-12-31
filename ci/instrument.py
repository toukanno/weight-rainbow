# Adds a log of the insets to the 1.0 app under test. Not part of the app.
import sys
root = sys.argv[1]
p = root + '/ios/App/App/MainViewController.swift'
s = open(p).read()
a = "        bridge?.registerPluginInstance(SpeechRecognition())\n"
assert s.count(a) == 1
s = s.replace(a, a + "        insetCheck(self)\n").replace("import Capacitor\n", "import Capacitor\nimport UIKit\nimport WebKit\n", 1)
s += '''
func insetLog(_ line: String) {
    let text = String(format: "%.2f ", Date().timeIntervalSince1970) + line + "\\n"
    let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("inset.log")
    if let h = try? FileHandle(forWritingTo: url) { h.seekToEndOfFile(); h.write(text.data(using: .utf8)!); try? h.close() } else { try? text.write(to: url, atomically: true, encoding: .utf8) }
}
func insetCheck(_ c: CAPBridgeViewController) {
    let env = ProcessInfo.processInfo.environment
    var n = 0
    Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { _ in
        guard let web = c.webView else { return insetLog("noweb") }
        n += 1
        let v = web.scrollView
        let native = "behavior=\\(v.contentInsetAdjustmentBehavior.rawValue) adjusted=\\(Int(v.adjustedContentInset.top)),\\(Int(v.adjustedContentInset.bottom)) safe=\\(Int(web.safeAreaInsets.top)),\\(Int(web.safeAreaInsets.bottom)) offset=\\(Int(v.contentOffset.y)) height=\\(Int(v.contentSize.height)) bounds=\\(Int(v.bounds.width))x\\(Int(v.bounds.height))"
        web.evaluateJavaScript("document.readyState+' env='+parseInt(getComputedStyle(document.body).paddingTop)+','+parseInt(getComputedStyle(document.body).paddingBottom)+' strip='+parseInt(getComputedStyle(document.body,'::before').height)+' first='+Math.round((document.querySelector('.app-shell')||document.body).getBoundingClientRect().top)+' inner='+innerHeight+' vv='+Math.round(visualViewport.height)+' focus='+(document.activeElement.matches('input,textarea')?Math.round(document.activeElement.getBoundingClientRect().bottom):'-')") { r, _ in
            insetLog("page=\\(r as? String ?? "none") \\(native)")
        }
        guard n == 28 else { return }
        if let tab = env["INSETCHECK_TAB"] {
            web.evaluateJavaScript("document.querySelector('[data-tab=\\"\\(tab)\\"]').click();setTimeout(()=>{const m=document.documentElement.scrollHeight-innerHeight;const e=[...document.querySelectorAll('.tab-page button,.tab-page h2')].find(e=>{const r=e.getBoundingClientRect();return r.width>30&&r.height>15&&r.top+scrollY>150&&r.top+scrollY-18<=m});if(e)scrollTo(0,e.getBoundingClientRect().top+scrollY-18)},800)")
        }
        if env["INSETCHECK_END"] != nil { web.evaluateJavaScript("scrollTo(0,99999)") }
        if env["INSETCHECK_KEY"] != nil { web.evaluateJavaScript("(()=>{const e=[...document.querySelectorAll('.tab-page input,.tab-page textarea')].filter(e=>e.offsetParent&&!/checkbox|radio|file|hidden|date|range/.test(e.type)&&e.getBoundingClientRect().height>20).pop();e.focus()})()") }
        if env["INSETCHECK_LAND"] != nil, #available(iOS 16.0, *) {
            web.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight))
        }
    }
}
'''
open(p, 'w').write(s)
p = root + '/ios/App/App/public/index.html'
s = open(p).read()
seed = '''<head><script>(()=>{const day=i=>{const d=new Date(Date.now()-i*864e5);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};const r=Array.from({length:40},(_,i)=>({dt:day(39-i),wt:65+Math.round(Math.sin(i/3)*12)/10,note:"",source:"manual"}));for(const [k,v] of Object.entries({records:r,settings:{language:"ja",theme:"prism"},firstLaunchDone:1}))localStorage.setItem("weightRainbow."+k,JSON.stringify(v))})()</script>'''
assert s.count('<head>') == 1
open(p, 'w').write(s.replace('<head>', seed, 1))
