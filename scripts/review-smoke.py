import datetime as dt, io, json, os, re, zipfile
from playwright.sync_api import sync_playwright

with sync_playwright() as browser:
    chromium = browser.chromium.launch()
    page = chromium.new_page(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
    page.set_default_timeout(90000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("console",lambda m: errors.append(m.text[:250]) if m.type=="error" and "WeightRainbow" in m.text else None)
    page.goto("http://127.0.0.1:"+os.environ.get("SMOKE_PORT","8946"))
    dates=[str(dt.date.today()-dt.timedelta(days=i)) for i in reversed(range(15))]
    rows=[dict(dt=d,wt=65+i/10,bf=18,note="one #walk",source="manual") for i,d in enumerate(dates)]
    page.evaluate("""rows=>{
      for (const [key,val] of Object.entries({firstLaunchDone:1,records:rows,settings:{language:"ja",cards:{3:"pin",4:"hide"}}}))
        localStorage.setItem("weightRainbow."+key,JSON.stringify(val));
    }""",rows)
    page.reload()
    page.wait_for_selector("#entryNote")
    page.evaluate("""()=>{
      window.act=selector=>{const el=document.querySelector(selector); if(!el)throw Error(selector);el.click()};
      window.tab=name=>act('[data-tab='+name+']');
      window.check=(ok,label)=>{if(!ok)throw Error(label)};
      window.saved=()=>JSON.parse(localStorage.getItem('weightRainbow.records'));
      window.field=(sel,value)=>{const el=document.querySelector(sel);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))};
      field('#entryNote','draft');
      act('[data-do=draft]');
      act('[data-do=resume]');
      check(document.querySelector('#entryNote').value==='draft','draft');
      tab('graph');
      act('[data-chart-period="7"]');
      act('[data-do=earlier]');
      check(document.querySelector('#dates7 [name=to]').value===saved()[7].dt,'previous week');
      act('[data-do=current]');
      const group=document.querySelector('#group7');
      group.value='week';group.dispatchEvent(new Event('change'));
      check(document.querySelector('#group7').value==='week','group');
      act('#rangeTools [data-pref=noForecast]');
      check(JSON.parse(localStorage.getItem('weightRainbow.settings')).noForecast,'forecast');
      act('[data-action=toggle-analytics]');
      const card=document.querySelector('[data-card="1"]');
      card.value='hide';card.dispatchEvent(new Event('change'));
      check(!document.querySelector('#insight-1'),'hide');
      tab('records');
      act('[data-do=pickAll]');act('[data-do=tag]');
      field('dialog [name=tag]','new');
      act('dialog [type=submit]');
      check(saved().every(r=>r.note.includes('#new')),'bulk tag');
      act('[data-action=undo]');
      check(saved().every(r=>!r.note.includes('#new')),'undo');
      act('[data-edit-date]');
      field('dialog [name=note]','edit');
      act('dialog [type=submit]');
      check(saved().at(-1).versions[0].before.note==='one #walk','revision');
      act('[data-edit-date]');
      act('[name=restoreVersion]');act('dialog [type=submit]');
      check(saved().at(-1).note==='one #walk','restore');
      act('[data-do=pickAll]');act('[data-do=remove]');act('dialog [type=submit]');
      check(saved().length===0,'delete');
      act('[data-action=undo]');
      check(saved().length===15,'restore bulk');
    }""")
    page.set_input_files("#csvImportInput",dict(name="sample.csv",mimeType="text/csv",buffer=b"date;weight(lb)\n2024-01-02;150\n2024-01-03;151"))
    page.wait_for_selector("dialog #backupBefore")
    page.evaluate("""()=>{
      field('#importFrom','2024-01-03');act('#restrictDates');act('dialog [type=submit]');
      check(saved().length===16 && saved()[0].dt==='2024-01-03','range import');
      check(saved()[0].wt===68.49,'pounds');
      tab('settings');
      check(document.querySelector('[data-forget]'),'transfer log');
    }""")
    page.on("dialog",lambda d:d.accept())
    page.evaluate("""()=>{
      const original=JSON.stringify(saved());
      act('[data-do=demo]');field('#demoWt','67');act('dialog [type=submit]');
      check(JSON.stringify(saved())===original,'isolated demo');
      tab('records');
      act('[data-pair]');field('dialog [name=pmWeight]','66.55');act('dialog [type=submit]');
      check(saved().at(-1).alternate.wt===66.55,'second reading');
      tab('input');field('#numberWeight','65.45');field('#measured7','08:30');act('[data-action=save-record]');
      const entry=saved().at(-1);
      check(entry.wt===65.45 && entry.measured==='08:30' && entry.alternate.wt===66.55,'preserve alternate on save');
      tab('graph');
    }""")
    # A pair saved in Records must be visible without changing the primary reading.
    review = page.locator("#pairedReport")
    original = page.evaluate("localStorage.getItem('weightRainbow.records')")
    review.locator("summary").click()
    review.locator("[data-review-day]").wait_for()
    assert review.locator(".pair-stats strong").inner_text() == "+1.1kg"
    review.locator("select").select_option("7")
    assert review.locator("[data-review-day]").get_attribute("data-review-day") == dates[-1]
    review.locator("[data-review-day] strong").click()
    assert page.locator("[data-edit-date]").get_attribute("data-edit-date") == dates[-1]
    page.evaluate("tab('graph')")
    review.locator("summary").click()
    review.locator("select").select_option("7")
    review.locator("[data-pair-shortcuts] button").click()
    assert page.locator("[data-filter=readings]").input_value() == "unassigned"
    assert page.locator("#dateRangeFrom").input_value() == dates[-7]
    assert page.locator("#dateRangeTo").input_value() == dates[-1]
    page.locator("#advanced summary").click()
    page.select_option("[data-filter=readings]", "paired")
    assert page.locator("[data-edit-date]").get_attribute("data-edit-date") == dates[-1]
    page.evaluate("act('[data-action=reset-filters]')")
    assert page.locator("[data-filter=readings]").input_value() == ""
    assert page.evaluate("localStorage.getItem('weightRainbow.records')") == original
    page.evaluate("tab('graph')")
    for name in ["month","week","notes","changes","habits"]:
        page.evaluate("name=>document.querySelector('[data-report='+name+']').open=true",name)
        page.wait_for_selector("[data-report="+name+"] table",state="attached",timeout=6000)
    page.evaluate("act('[data-chart-period=all]')")
    page.evaluate("document.querySelector('#body7').open=true")
    page.wait_for_selector("#bodyIndex",state="attached",timeout=6000)
    page.evaluate("""()=>{
      field("#bodyIndex","0");
      check(document.querySelector("#bodyValue").textContent.includes(saved()[0].dt),"linked charts");
      check(document.querySelectorAll("#body7 svg line").length>=2,"markers");
      tab("settings");
    }""")
    page.evaluate("""()=>{
      const values=saved().map(r=>r.wt);
      const pref=(key,value)=>{
        const el=document.querySelector('[data-pref='+key+']');
        el.value=value;
        el.dispatchEvent(new Event("change",{bubbles:true}));
      };
      pref("displayUnit","lb");tab("records");
      check(document.querySelector(".record-weight").textContent.includes("lb"),"lb");
      tab("settings");pref("displayUnit","kg");
      check(saved().every((r,i)=>r.wt===values[i]),"unit round trip");
      for(const name of ["height7","tagPrefs","protected7","diagnostics"]){
        act("[data-do="+name+"]");check(document.querySelector("dialog"),name);act("dialog [data-cancel]");
      }
      act("[data-do=snapshot7]");act("[data-copy7]");act("dialog [data-cancel]");
      tab("calendar");act("[data-do=week7view]");
      check(document.querySelectorAll("#weekCalendar7 [data-day]").length===7,"week view");
      act("[data-do=weekBack]");act("[data-do=weekNext]");act("[data-do=week7view]");
      tab("graph");
      for(const name of ["rest7","periods","recap","event7"]){
        act("[data-do="+name+"]");check(document.querySelector("dialog"),name);act("dialog [data-cancel]");
      }
      act("[data-pref=showBand7]");pref("smooth7","0.2");
      const bounds=document.querySelector('[data-bounds=band]');
      bounds.elements.low.value=64;bounds.elements.high.value=69;bounds.requestSubmit();
      act("[data-do=comparePoints]");
      tab("input");act("[data-do=plans]");act("dialog [data-cancel]");
      tab("settings");act("[data-pref=logOnly]");tab("graph");
      check(!document.querySelector("#insight-0, [data-report], #pairedReport"),"log only");
      tab("settings");act("[data-pref=logOnly]");
    }""")
    # Losing weight below BMI 18.5 must not be praised. The same loss above it still is.
    for height,praised in [(180,False),(160,True)]:
        low=chromium.new_page(viewport={"width":375,"height":812})
        low.on("pageerror",lambda e: errors.append(str(e)))
        low.goto("http://127.0.0.1:"+os.environ.get("SMOKE_PORT","8946"))
        low.evaluate("""([days,height])=>{
          const records=days.map((dt,i)=>({dt,wt:59-i*0.3,source:"manual"}));
          for (const [key,val] of Object.entries({firstLaunchDone:1,records,profile:{heightCm:height},settings:{language:"ja",goalWeight:50}}))
            localStorage.setItem("weightRainbow."+key,JSON.stringify(val));
        }""",[dates[:-1],height])
        low.reload()
        low.wait_for_selector("#entryNote")
        found=low.evaluate("""()=>{
          const has=text=>document.querySelector('#app').textContent.includes(text);
          const field=document.querySelector('#numberWeight');
          field.value='54.5';field.dispatchEvent(new Event('input',{bubbles:true}));
          document.querySelector('[data-action=save-record]').click();
          const rainbow=Boolean(document.querySelector('#rainbowOverlay')),lowest=has('新しい最低体重を記録！');
          document.querySelector('[data-tab=graph]').click();
          return {saved:JSON.parse(localStorage.getItem('weightRainbow.records')).at(-1).wt,rainbow,lowest,
            best:has('自己ベスト更新！'),score:has('モメンタムスコア'),fast:has('順調に減量中！')};
        }""")
        assert found==dict(saved=54.5,rainbow=praised,lowest=praised,best=praised,score=praised,fast=praised),(height,found)
        low.close()
    page.evaluate("""()=>{
      tab("graph");
      check(!document.querySelector('[data-card="3"]')&&!document.querySelector('#insight-3'),'calorie card removed');
      check(document.querySelector('[data-card="4"]').value==='hide'&&!document.querySelector('#insight-4'),'saved card positions');
      check(document.querySelectorAll('.card-choice').length===38,'other cards stay');
      tab("settings");
      check(document.querySelector('#privacyInfo a').href.endsWith('/docs/privacy-policy.html'),'privacy policy link');
      check(document.querySelector('#healthInfo').textContent.includes('医師に相談'),'doctor note');
      check(document.querySelectorAll('#healthInfo a[href*="who.int"]').length===2,'BMI sources');
    }""")
    voice=chromium.new_page(viewport={"width":375,"height":812},reduced_motion="reduce")
    voice.on("pageerror",lambda e: errors.append(str(e)))
    voice.on("dialog",lambda d:d.accept())
    voice.add_init_script("""
      window.SpeechRecognition=class {
        get processLocally(){return true} set processLocally(value){}
        start(){this.onstart();this.onresult({results:[[{transcript:'75 pounds'}]]});this.onend()}
        stop(){} abort(){}
      };
      window.TextDetector=class {
        async detect(){return [{rawValue:'66.4 kg'},{rawValue:'71.2 kg'}]}
      };
    """)
    voice.goto("http://127.0.0.1:"+os.environ.get("SMOKE_PORT","8946"))
    voice.evaluate("""day=>{
      for (const [key,val] of Object.entries({firstLaunchDone:1,records:[{dt:day,wt:66,source:"manual"}],settings:{language:"ja"}}))
        localStorage.setItem("weightRainbow."+key,JSON.stringify(val));
    }""",dates[-2])
    voice.reload()
    voice.wait_for_selector("#entryNote")
    voice.evaluate("""()=>{
      const act=selector=>document.querySelector(selector).click();
      const saved=()=>JSON.parse(localStorage.getItem('weightRainbow.records'));
      const check=(ok,label)=>{if(!ok)throw Error(label)};
      act('[data-mode=voice]');act('[data-action=toggle-voice]');
      check(document.querySelector('.voice-transcript').textContent==='75 pounds','transcript');
      act('[data-action=save-record]');
      check(saved().length===1,'unusable transcript must block the voice save');
      act('[data-quick-adj="+0.1"]');act('[data-action=quick-save]');
      check(saved().length===2 && saved()[1].wt===66.1 && saved()[1].source==='quick','quick save after failed voice input');
    }""")
    voice.evaluate("""()=>{
      document.querySelector('[data-tab=graph]').click();
      const canvas=document.querySelector('#chart'),box=canvas.getBoundingClientRect();
      const tip=document.querySelector('#chartTooltip');
      const drag=(x,y)=>{
        const touch=new Touch({identifier:1,target:canvas,clientX:x,clientY:y});
        canvas.dispatchEvent(new TouchEvent('touchmove',{touches:[touch],changedTouches:[touch],bubbles:true}));
      };
      let shown=false;
      for(let x=box.left;x<=box.right&&!shown;x+=8)for(let y=box.top;y<=box.bottom&&!shown;y+=8){
        drag(x,y);shown=tip.style.display==='block';
      }
      if(!shown||!tip.textContent.includes('66'))throw Error('chart touch drag');
    }""")
    today=dates[-1]
    backup=dict(records=[dict(dt=dates[0],wt=65,bmi=20.1),dict(dt=today,wt=65,bmi=22.5)],
        profile=dict(name="",heightCm=170,age="",gender="unspecified"),
        settings=dict(heights=[dict(dt="2000-01-01",cm="180"),dict(dt=today,cm="170")],
            goalWeight=60,goalBase=70,goalStart=dates[0],goalMode="loss",weekNotes={dates[0]:"week note"},events7=[dict(dt=dates[1],name="trip")]))
    voice.evaluate("document.querySelector('[data-tab=settings]').click()")
    voice.set_input_files("#importInput",dict(name="backup.json",mimeType="application/json",buffer=json.dumps(backup).encode()))
    voice.wait_for_selector("dialog #backupBefore")
    voice.evaluate("""day=>{
      document.querySelector('dialog [name=replace]').checked=true;
      for(const key of ['goal','weekNotes','heights','events7'])document.querySelector('dialog [name=extra-'+key+']').checked=true;
      document.querySelector('dialog [type=submit]').click();
      const saved=JSON.parse(localStorage.getItem('weightRainbow.records'));
      const bmi=saved.find(r=>r.dt===day)?.bmi;
      if(bmi!==20.1)throw Error('dated height BMI: '+bmi);
      const s=JSON.parse(localStorage.getItem('weightRainbow.settings'));
      if(s.goalWeight!==60||s.goalBase!==70||s.goalStart!==day||s.weekNotes[day]!=='week note'||s.heights.length!==2||s.events7[0].name!=='trip')
        throw Error('restored settings: '+JSON.stringify(s));
      if(saved.at(-1).bmi!==22.5)throw Error('current height BMI: '+saved.at(-1).bmi);
      document.querySelector('[data-tab=records]').click();
      if(!document.querySelector('.records-panel .bmi-note a[href*="who.int"]'))throw Error('BMI source next to records');
    }""",dates[0])
    voice.evaluate("""()=>{
      document.querySelector('[data-tab=input]').click();
      document.querySelector('[data-mode=photo]').click();
    }""")
    voice.set_input_files("#photoInput","ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")
    voice.wait_for_selector("[data-pick-weight]")
    voice.evaluate("""()=>{
      const act=selector=>document.querySelector(selector).click();
      const text=()=>localStorage.getItem('weightRainbow.records');
      const before=text();
      act('[data-action=save-record]');
      if(text()!==before)throw Error('ambiguous photo must block the photo save');
      act('[data-quick-adj="-0.1"]');act('[data-action=quick-save]');
      if(text()===before||JSON.parse(text()).at(-1).source!=='quick')throw Error('quick save with ambiguous photo');
    }""")
    # Both readings of a day must survive CSV and Excel, and older files must still load.
    reading=lambda wt,note,**more:dict(dict(wt=wt,bmi=None,bf=None,note=note,source="manual",imageName="",createdAt=None),**more)
    paired=[dict(reading(64,"one reading"),dt=dates[0]),
        dict(reading(65.1,"morning, main",bf=20.5),dt=dates[1],period="am",alternate=reading(66.2,"evening",source="voice")),
        dict(reading(66.4,"evening\nmain"),dt=dates[2],period="pm",alternate=reading(65.3,"morning",bf=21)),
        dict(reading(66,""),dt=dates[3],period="pm")]
    files=chromium.new_page(viewport={"width":375,"height":812},reduced_motion="reduce")
    files.on("pageerror",lambda e: errors.append(str(e)))
    files.goto("http://127.0.0.1:"+os.environ.get("SMOKE_PORT","8946"))
    def start(records,lang):
        files.evaluate("""([records,language])=>{
          localStorage.clear();
          for(const [key,value] of Object.entries({firstLaunchDone:1,records,settings:{language}}))
            localStorage.setItem('weightRainbow.'+key,JSON.stringify(value));
        }""",[records,lang])
        files.reload()
        files.click("[data-tab=records]")
    stored=lambda:files.evaluate("JSON.parse(localStorage.getItem('weightRainbow.records'))")
    def download(action):
        with files.expect_download() as file:
            files.click("[data-action="+action+"]")
        return file.value.path().read_bytes()
    def load(selector,name,content):
        files.set_input_files(selector,dict(name=name,mimeType="application/octet-stream",buffer=content))
        if name.endswith("xlsx"):
            files.click("dialog [type=submit]")
        files.wait_for_selector("dialog #backupBefore")
        files.evaluate("document.querySelectorAll('dialog [name=replace]').forEach(el=>el.checked=true)")
        files.evaluate("document.querySelectorAll('dialog details').forEach(el=>el.open=true)")
        text=files.inner_text("dialog")
        files.click("dialog [type=submit]")
        files.wait_for_selector("dialog",state="detached")
        return text
    for lang,newest in [("ja",False),("en",False),("ja",True)]:
        start(paired,lang)
        if newest:
            files.evaluate("document.querySelector('#newFirst').checked=true")
        exported={"pairs.csv":download("export-csv"),"pairs.xlsx":download("export-excel")}
        lines=exported["pairs.csv"].decode("utf-8-sig").split("\r\n")
        assert lines[0].endswith("時間帯,代表値" if lang=="ja" else "Time of day,Daily value"),lines[0]
        assert len(lines)==7,lines
        for name,content in exported.items():
            start([],lang)
            text=load("#book7" if name.endswith("xlsx") else "#csvImportInput",name,content)
            assert "66.2" in text and "65.1" in text,text
            assert stored()==paired,(lang,newest,name,stored())
    # Excel adds furigana to typed Japanese text. It must not become part of the value.
    typed=io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(exported["pairs.xlsx"])) as source,zipfile.ZipFile(typed,"w") as target:
        for item in source.namelist():
            text=source.read(item)
            if item=="xl/worksheets/sheet1.xml":
                text,count=re.subn('<c r="([A-Z]+[0-9]+)"[^>]*>(?:(?!</c>).)*朝(?:(?!</c>).)*</c>',
                    r'<c r="\1" t="inlineStr"><is><t>朝</t><rPh sb="0" eb="1"><t>アサ</t></rPh></is></c>',text.decode())
                assert count==2,count
                text=text.encode()
            target.writestr(item,text)
    start([],"ja")
    load("#book7","typed.xlsx",typed.getvalue())
    assert stored()==paired,stored()
    # A legacy sum must not make its row unreadable.
    start([dict(paired[1],wt=78.80000000000001)],"ja")
    legacy=download("export-csv")
    start([],"ja")
    load("#csvImportInput","legacy.csv",legacy)
    assert stored()[0]["wt"]==78.8 and stored()[0]["alternate"]["wt"]==66.2,stored()
    start(paired,"ja")
    old="日付,体重 (kg),BMI,体脂肪率 (%),入力方法,メモ\r\n"+dates[1]+",65,,,manual,old file"
    load("#csvImportInput","old.csv",old.encode("utf-8-sig"))
    assert stored()[1]["wt"]==65 and stored()[1]["alternate"]["wt"]==66.2,stored()[1]
    start([{k:v for k,v in r.items() if k not in ("period","alternate")} for r in paired],"ja")
    assert download("export-csv").decode("utf-8-sig").split("\r\n")[0].endswith("入力方法,メモ"),"unchanged columns"
    assert not errors,errors
    print("Draft, graphs, card preferences, selection, edits, undo, range import, voice fallback, chart touch, dated BMI restore, photo fallback and morning/evening CSV and Excel round trips passed")
    chromium.close()
