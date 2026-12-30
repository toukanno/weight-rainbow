import datetime as dt, json
from playwright.sync_api import sync_playwright
date=lambda i:str(dt.date.today()-dt.timedelta(days=i))
with sync_playwright() as p:
 b=p.chromium.launch()
 for lang,width in [('ja',320),('en',320),('ja',820)]:
  page=b.new_page(reduced_motion='reduce',viewport=dict(width=width,height=820))
  page.set_default_timeout(25000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text[:160]) if e.type=='error' else None)
  page.goto('http://127.0.0.1:8946')
  records=[dict(dt=date(i),wt=60+i,note='memo',source='manual') for i in reversed(range(9))]
  # Opening directly on Graph must render both reports before any tab switch.
  if width == 320:
   page.evaluate('data=>Object.entries(data).forEach(([k,v])=>localStorage.setItem("weightRainbow."+k,JSON.stringify(v)))',
                 dict(records=records,settings=dict(language=lang,startTab='graph'),firstLaunchDone=1))
   page.reload()
   page.wait_for_selector('.weekly-report .ribbon-bar')
   page.click('#pairedReport summary')
   page.wait_for_selector('#pairedReport [data-pair-shortcuts] button')
   assert page.locator('#pairedReport [data-review-day]').count()==0
   assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  page.evaluate('data=>Object.entries(data).forEach(([k,v])=>localStorage.setItem("weightRainbow."+k,JSON.stringify(v)))',dict(records=records,settings=dict(language=lang),firstLaunchDone=1))
  page.reload()
  saved=lambda:page.evaluate('JSON.parse(localStorage.getItem("weightRainbow.records"))')
  click=page.click
  fill=page.fill
  tab=lambda name:click('[data-tab='+name+']')
  action=lambda name:click('[data-action='+name+']')
  submit=lambda:click('dialog button[type=submit]')
  for name in ['settings','graph','records','calendar','input']:
   tab(name)
   assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (lang,width,name)
  assert not page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/excel.js'))")
  tab('records')
  click('#advanced summary')
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  fill('[data-filter=wMin]',"63")
  fill('[data-filter=wMax]',"65")
  page.select_option('[data-filter=sort]',"light")
  assert page.locator('[data-edit-date]').count()==3
  assert page.locator('[data-edit-date]').first.get_attribute('data-edit-date')==date(3)
  page.check('[data-filter=emptyFat]')
  page.check('[data-source-choice=photo]')
  assert not page.locator('[data-edit-date]').count()
  page.check('[data-source-choice=manual]')
  assert page.locator('[data-edit-date]').count()==3
  with page.expect_download() as file:
   action('export-excel')
  assert file.value.path().read_bytes()[:2]==b'PK'
  action('reset-filters')
  tab('settings')
  page.select_option('#backupMode','records')
  with page.expect_download() as file:
   action('export-data')
  backup=json.loads(file.value.path().read_text())
  assert backup['count']==9 and backup['formatVersion']==1 and 'profile' not in backup and 'settings' not in backup
  page.set_input_files('#importInput',dict(name='future.json',mimeType='application/json',buffer=json.dumps({**backup,'formatVersion':2}).encode()))
  page.wait_for_selector('#feedback.warn')
  assert len(saved())==9 and not page.locator('dialog').count()
  page.locator('#heightCm').press_sequentially('172.5')
  assert page.input_value('#heightCm')=='172.5'
  save_profile=page.locator('[data-action=save-profile]')
  assert save_profile.is_visible() and save_profile.is_enabled()
  save_profile.press('Enter')
  assert page.evaluate('JSON.parse(localStorage.getItem("weightRainbow.profile")).heightCm')==172.5
  assert page.locator('#feedback').is_visible()
  tab('graph')
  click('[data-chart-period="7"]')
  assert '63.0kg' in page.locator('.stat-grid').first.inner_text()
  tab('calendar')
  page.wait_for_timeout(480)
  click('[data-day="'+date(0)+'"]')
  fill('dialog [name=wt]','0')
  submit()
  assert page.inner_text('.sheet-error')
  fill('dialog [name=wt]','６３．５')
  fill('dialog [name=bf]','15')
  fill('dialog [name=note]','updated')
  page.wait_for_timeout(480)
  submit()
  assert saved()[-1]['wt']==63.5 and saved()[-1]['bf']==15
  action('undo')
  assert saved()==records
  click('[data-day="'+date(0)+'"]')
  click('[data-cancel]')
  tab('records')
  page.locator('[data-edit-date]').first.click()
  fill('dialog [name=note]','edited')
  submit()
  assert saved()[-1]['note']=='edited'
  page.reload()
  assert saved()[-1]['note']=='edited'
  page.once('dialog',lambda d:d.dismiss())
  action('save-record')
  assert saved()[-1]['note']=='edited'
  tab('records')
  csv=f'date,wt,bmi,bf,source,note\n{date(0)},50,,,,new\n{date(12)},55,,,,backup\n{date(-1)},60,,,,invalid'
  page.set_input_files('#csvImportInput',dict(name='test.csv',mimeType='text/csv',buffer=csv.encode()))
  submit()
  assert len(saved())==10 and saved()[-1]['note']=='edited'
  action('undo')
  assert len(saved())==9
  tab('settings')
  page.set_input_files('#importInput',dict(name='test.json',mimeType='application/json',buffer=json.dumps(dict(records=[dict(dt=date(0),wt=71),None])).encode()))
  click('dialog input[name=replace]')
  submit()
  assert saved()[-1]['wt']==71
  tab('input')
  action('undo')
  assert saved()[-1]['wt']==60
  page.evaluate('() => {Storage.prototype.setItem=()=>{throw new Error("quota")}}')
  fill('#entryNote','preserve')
  page.once('dialog',lambda d:d.accept())
  action('save-record')
  assert page.input_value('#entryNote')=='preserve' and page.is_visible('#feedback.warn') and saved()[-1]['wt']==60
  page.reload()
  tab('records')
  page.once('dialog',lambda d:d.accept())
  page.locator('[data-delete-date]').first.click()
  tab('settings')
  page.once('dialog',lambda d:d.accept())
  action('reset-data')
  assert not saved() and not page.locator('[data-action=undo]').count()
  assert not errors,errors
  print(lang,width,'PASS',flush=True)
  page.close()
