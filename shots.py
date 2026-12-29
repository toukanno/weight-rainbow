import base64,json,sys
from playwright.sync_api import sync_playwright
ROOT="http://127.0.0.1:8946/"
def emit(name,raw):
    data=base64.b64encode(raw).decode(); print("BEGIN",name)
    for i in range(0,len(data),4000): print("D:"+data[i:i+4000])
    print("END",name,flush=True)
def jpg(page,name): page.wait_for_timeout(500); emit(name,page.screenshot(type="jpeg",quality=55))
with sync_playwright() as p:
    b=p.chromium.launch()
    b.new_context().set_default_timeout(8000)
    if sys.argv[1]=="themes":
      c=b.new_context(viewport=dict(width=1280,height=800),locale="ja-JP",reduced_motion="reduce"); page=c.new_page(); page.goto(ROOT+"index.html")
      page.click("[data-lang=ja]"); page.wait_for_selector("[data-welcome=start]"); jpg(page,"welcome2")
      def look(name,settings,w=1280,h=800):
          page.set_viewport_size(dict(width=w,height=h))
          page.evaluate('s=>{localStorage.setItem("weightRainbow.settings",JSON.stringify({language:"ja",...s}));localStorage.setItem("weightRainbow.firstLaunchDone","1");localStorage.setItem("weightRainbow.records",JSON.stringify([{dt:"2026-12-27",wt:66.2,source:"manual"},{dt:"2026-12-28",wt:65.4,source:"manual"}]))}',settings)
          page.reload(); page.wait_for_selector("[data-tab=input]"); print(name,page.evaluate("document.body.className+'|'+document.body.dataset.theme")); jpg(page,name)
      for t in ["midnight","mint","sunrise"]: look("theme-"+t,dict(theme=t))
      look("contrast",dict(theme="prism",contrast=True,highContrast=True))
      look("input-tall",dict(theme="prism"),390,1900)
    else:
      # The look without html.web must match main, which is what the iOS app shows.
      for w,h in [(390,844),(1024,768)]:
          got=[]
          for path in ["base/index.html","index.html"]:
              c=b.new_context(viewport=dict(width=w,height=h),locale="ja-JP",reduced_motion="reduce"); q=c.new_page()
              q.goto(ROOT+path); q.wait_for_selector("[data-lang=ja]")
              un=lambda:q.evaluate("document.documentElement.classList.remove('web')")
              un(); q.wait_for_timeout(900); shots=[q.screenshot()]
              q.click("[data-lang=ja]"); q.wait_for_timeout(900); shots.append(q.screenshot())
              q.click("[data-welcome=start]"); q.wait_for_timeout(900); shots.append(q.screenshot(full_page=True)); got.append(shots); c.close()
          print("NATIVE_SAME",w,[x==y for x,y in zip(*got)],flush=True)
