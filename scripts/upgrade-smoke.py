import datetime as dt, json, os
from playwright.sync_api import sync_playwright

# Open storage written by 1.0 in the current build, then move it through every
# file format. No record may change or disappear, and nothing may leave the device.
URL = "http://127.0.0.1:" + os.environ.get("SMOKE_PORT", "8946")
day = lambda i: str(dt.date.today() - dt.timedelta(days=i))
key = lambda name: "weightRainbow." + name

# 1.0 cut notes at 100 UTF-16 units, so the last emoji could be stored in half.
HALF = "x" * 99 + "\ud83d"
NOTES = ["朝食前 #睡眠", 'a,b "quoted"', "改行\n二行目", "😀" * 50, "=1+1", "<a&b>", "", HALF]


def record(i):
    wt = round(60 + (i * 37 % 1500) / 100, 2)
    return dict(dt=day(i), wt=wt, bmi=None if i % 4 else round(wt / 1.725 ** 2, 1),
                bf=None if i % 3 else 15.55, note=NOTES[i % len(NOTES)] if i < 24 else "n%d" % i,
                source=["manual", "voice", "quick", "photo", "import"][i % 5],
                imageName="scale.jpg" if i % 5 == 3 else "", createdAt=day(i) + "T12:00:00")


RECORDS = [record(i) for i in reversed(range(400))]
PROFILE = dict(name="Sample", heightCm=172.5, age=28, gender="male")
SETTINGS = dict(language="ja", theme="forest", chartStyle="compact", adPreviewEnabled=True, goalWeight=60.5,
                reminderEnabled=False, reminderTime="21:00", autoTheme=False)
OLD = {key("records"): json.dumps(RECORDS), key("profile"): json.dumps(PROFILE),
       key("settings"): json.dumps(SETTINGS), key("firstLaunchDone"): "1"}
EMPTY = {key("firstLaunchDone"): "1"}


def pick(rows, fields):
    whole = lambda v: v.replace("\ud83d", "") if isinstance(v, str) and v == HALF else v
    return [{f: whole(r.get(f)) for f in fields} for r in rows]


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors, requests = [], []

    def open_app(storage):
        page = browser.new_context(reduced_motion="reduce", viewport=dict(width=375, height=812), locale="ja-JP").new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: r.url.startswith((URL, "blob:", "data:")) or requests.append(r.url))
        page.on("dialog", lambda d: d.accept())
        page.goto(URL)
        page.evaluate("data=>{localStorage.clear();Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v))}", storage)
        page.reload()
        page.wait_for_selector("main")
        return page

    # Read storage back as escaped ASCII because half an emoji cannot be sent as UTF-8.
    saved = lambda page, name="records": json.loads(page.evaluate(
        """k=>(localStorage.getItem(k)||"null").replace(/[^\\x00-\\x7f]/g,
          c=>"\\\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"))""", key(name)))

    def download(page, tab, action):
        page.click(f"[data-tab={tab}]")
        with page.expect_download() as file:
            page.evaluate("name=>document.querySelector(`[data-action=${name}]`).click()", action)
        return file.value.path().read_bytes()

    def restore(name, tab, selector, content, fields, expected, before=None):
        page = open_app(EMPTY)
        page.click(f"[data-tab={tab}]")
        page.set_input_files(selector, dict(name=name, mimeType="application/octet-stream", buffer=content))
        if before:
            before(page)
        page.wait_for_selector("dialog #backupBefore")
        page.evaluate("()=>document.querySelectorAll('dialog [type=checkbox]').forEach(el=>el.checked=true)")
        page.click("dialog [type=submit]")
        page.wait_for_function("k=>localStorage.getItem(k)", arg=key("records"))
        page.reload()
        actual, wanted = pick(saved(page), fields), pick(expected, fields)
        assert len(actual) == len(wanted), (name, len(actual), len(wanted))
        wrong = [(a, b) for a, b in zip(actual, wanted) if a != b]
        assert not wrong, (name, len(wrong), wrong[:2])
        print(name, len(actual), "PASS", flush=True)
        return page

    app = open_app(OLD)
    assert not app.locator("[data-lang]").count(), "first launch shown again"
    for tab in ["graph", "records", "calendar", "settings"]:
        app.click(f"[data-tab={tab}]")
    assert app.input_value("#goalWeight") == "60.5" and app.input_value("#heightCm") == "172.5"
    for name, value in [("records", RECORDS), ("profile", PROFILE), ("settings", SETTINGS)]:
        assert saved(app, name) == value, name + " changed just by opening the app"

    everything = ["dt", "wt", "bmi", "bf", "note", "source", "imageName", "createdAt"]
    table = ["dt", "wt", "bf", "note"]
    restored = restore("backup.json", "settings", "#importInput", download(app, "settings", "export-data"), everything, RECORDS)
    assert saved(restored, "profile") == PROFILE and saved(restored, "settings")["goalWeight"] == 60.5
    legacy = json.dumps(dict(exportedAt=day(0) + "T00:00:00Z", profile=PROFILE, settings=SETTINGS, records=RECORDS))
    restore("backup-1.0.json", "settings", "#importInput", legacy.encode(), everything, RECORDS)
    restore("records.csv", "records", "#csvImportInput", download(app, "records", "export-csv"), table, RECORDS)
    restore("records.xlsx", "records", "#book7", download(app, "records", "export-excel"), table, RECORDS,
            before=lambda page: page.click("dialog [type=submit]"))

    assert not requests, requests
    assert not errors, errors
    print("upgrade from 1.0 PASS")
    browser.close()
