import base64
from playwright.sync_api import sync_playwright
URL="http://127.0.0.1:8946/index.html"
def out(page,name,full=False):
    page.wait_for_timeout(600)
    data=base64.b64encode(page.screenshot(type="jpeg",quality=55,full_page=full)).decode()
    print("BEGIN",name)
    for i in range(0,len(data),4000): print("D:"+data[i:i+4000])
    print("END",name,flush=True)
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in [(390,844),(1280,800)]:
        c=b.new_context(viewport=dict(width=w,height=h),locale="ja-JP"); page=c.new_page()
        errors=[]; page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL); page.wait_for_selector("[data-lang=ja]"); out(page,f"lang-{w}")
        page.click("[data-lang=ja]"); page.wait_for_selector("[data-welcome=start]"); out(page,f"welcome-{w}")
        page.click("[data-welcome=sample]"); page.wait_for_selector(".weekly-report .ribbon-day"); out(page,f"graph-{w}")
        for tab in ["input","calendar","records","settings"]:
            page.click(f"[data-tab={tab}]"); out(page,f"{tab}-{w}")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(tab,w)
        print("ERRORS",w,errors)
        c.close()
    c=b.new_context(viewport=dict(width=320,height=568),locale="en-US"); page=c.new_page(); page.goto(URL); page.wait_for_selector("[data-lang=en]"); out(page,"lang-320")
