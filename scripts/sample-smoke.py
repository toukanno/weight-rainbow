import json, os
from playwright.sync_api import sync_playwright

# First launch, sample mode isolation and the voice confirmation card.
URL = "http://127.0.0.1:" + os.environ.get("SMOKE_PORT", "8946")
STORAGE = "()=>JSON.stringify(Object.entries(localStorage).sort())"
SHOTS = os.environ.get("SMOKE_SHOTS")

with sync_playwright() as browser:
    chromium = browser.chromium.launch()
    page = chromium.new_page(viewport={"width": 375, "height": 812}, reduced_motion="reduce", locale="ja-JP")
    errors, downloads = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.on("download", lambda d: downloads.append(d.suggested_filename))
    page.add_init_script("""
      window.SpeechRecognition=class {
        get processLocally(){return true} set processLocally(value){}
        start(){this.onstart();this.onresult({results:[[{transcript:window.said||'72.55kg'}]]});this.onend()}
        stop(){} abort(){}
      };
    """)

    def shot(name):
        if SHOTS:
            page.screenshot(path=f"{SHOTS}/{name}.png")

    page.goto(URL)
    page.click('[data-lang="ja"]')
    page.wait_for_selector("[data-welcome=sample]")
    shot("welcome")
    page.click("[data-welcome=sample]")
    page.wait_for_selector(".weekly-report .ribbon-day")
    shot("sample")
    before = page.evaluate(STORAGE)

    review = page.locator("#pairedReport")
    review.locator("summary").click()
    review.locator("[data-review-day]").first.wait_for()
    assert review.locator("[data-review-day]").count() == 7
    review.locator("[data-more-pairs]").click()
    assert review.locator("[data-review-day]").count() == 14
    review.locator("select").select_option("7")
    assert review.locator("[data-review-day]").count() == 5
    assert review.locator("[data-more-pairs]").is_hidden()
    assert page.evaluate(STORAGE) == before

    # Press every control on every tab. Nothing may reach storage or a file.
    result = page.evaluate("""async()=>{
      const skip='[data-action=exit-sample],[data-tab],[data-action=zoom-photo],[type=file],a';
      const key=el=>el.outerHTML.replace(/>[^]*/,'').replace(/ (class|aria-[a-z]+|style)="[^"]*"/g,'');
      const wait=()=>new Promise(done=>setTimeout(done,0));
      const missing=[];
      let pressed=0;
      for(const tab of [...document.querySelectorAll('[data-tab]')].map(el=>el.dataset.tab)){
        const seen=new Set();
        while(true){
          if(!document.querySelector('[data-action=exit-sample]')){missing.push(tab);break;}
          if(!document.querySelector('[data-tab='+tab+'].active'))document.querySelector('[data-tab='+tab+']').click();
          document.querySelectorAll('#app details').forEach(el=>el.open=true);
          const next=[...document.querySelectorAll('#app button,#app input[type=checkbox],#app select')]
            .find(el=>!el.disabled&&!el.matches(skip)&&!seen.has(key(el)));
          if(!next||seen.size>400)break;
          seen.add(key(next));pressed++;
          if(next.matches('select')){next.selectedIndex=next.options.length-1;next.dispatchEvent(new Event('change',{bubbles:true}));}
          else next.click();
          await wait();
          const dialog=document.querySelector('dialog');
          if(dialog){
            dialog.querySelectorAll('input[type=checkbox]').forEach(el=>el.checked=true);
            dialog.querySelectorAll('input[required]').forEach(el=>{if(!el.value)el.value=el.type==='number'?'70':'x';});
            dialog.querySelector('[type=submit]')?.click();
            await wait();
            document.querySelectorAll('dialog').forEach(el=>{el.querySelector('[data-cancel]')?.click();el.remove();});
          }
        }
      }
      return {pressed,missing};
    }""")
    assert result["pressed"] > 60 and not result["missing"], result
    assert page.evaluate(STORAGE) == before, "sample mode wrote to storage"
    assert not downloads, downloads

    page.click("[data-action=exit-sample]")
    page.wait_for_selector(".sample-banner", state="detached")
    assert page.evaluate(STORAGE) == before
    assert page.evaluate("!localStorage.getItem('weightRainbow.records')||localStorage.getItem('weightRainbow.records')==='[]'")

    # Recognized speech waits for confirmation, then saves the exact value.
    records = "()=>JSON.parse(localStorage.getItem('weightRainbow.records')||'[]')"
    page.evaluate("""()=>{
      const act=selector=>document.querySelector(selector).click();
      act('[data-tab=input]');act('[data-mode=voice]');act('[data-action=toggle-voice]');
    }""")
    page.wait_for_selector(".voice-confirm")
    page.locator(".voice-confirm").scroll_into_view_if_needed()
    shot("voice")
    page.evaluate("document.querySelector('[data-action=save-record]').click()")
    assert page.evaluate(records) == [], "unconfirmed speech was saved"
    page.evaluate("document.querySelector('[data-action=voice-confirm]').click()")
    saved = page.evaluate(records)
    assert len(saved) == 1 and saved[0]["wt"] == 72.55 and saved[0]["source"] == "voice", saved
    page.evaluate("""()=>{
      const act=selector=>document.querySelector(selector).click();
      window.said='71.35kg';
      act('[data-mode=voice]');act('[data-action=toggle-voice]');act('[data-action=voice-fix]');
    }""")
    assert page.evaluate("document.querySelector('#numberWeight').value") == "71.35"
    assert len(page.evaluate(records)) == 1
    page.evaluate("window.scrollTo(0,0)")
    shot("input")
    assert not errors, errors
    print("First launch, sample isolation (%d controls) and voice confirmation passed" % result["pressed"])
    chromium.close()
