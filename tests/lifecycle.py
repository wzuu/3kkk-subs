from playwright.sync_api import sync_playwright
import os, re, datetime
site=os.getenv('SITE','http://localhost:4412/')
with sync_playwright() as w:
 b=w.webkit.launch() if os.getenv('WEBKIT') else w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(locale='zh-CN',timezone_id="Asia/Shanghai",viewport={'width':390,'height':840},accept_downloads=True)
 p.set_default_timeout(18000)
 p.clock.set_fixed_time(datetime.datetime.fromisoformat('2026-12-24T12:00:00+08:00'))
 errors=[];downloads=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('download',lambda d:downloads.append(d))
 def click(label):p.get_by_text(label,exact=True).first.click()
 def snap(name):
  p.wait_for_timeout(400)
  if os.getenv('SCREEN_DIR'):p.screenshot(path=os.path.join(os.environ['SCREEN_DIR'],name+'.png'))
 def ledger():return p.evaluate('JSON.parse(localStorage.getItem("bills.v1"))')
 def amount():return p.locator('.amount').get_attribute('aria-label')
 p.goto(site)
 click('保留演示')
 p.wait_for_timeout(600)
 for width in [320,375,390,430]:
  p.set_viewport_size(dict(width=width,height=870))
  p.wait_for_timeout(350)
  tab=p.locator('.periodGlass')
  origin=tab.bounding_box()
  y=p.locator('section.calendar').bounding_box()['y']
  click('未来12个月')
  p.wait_for_timeout(550)
  chosen=tab.bounding_box()
  value=p.locator('.amount').bounding_box()
  assert abs(chosen['y']-origin['y'])<1 and abs(chosen['x']-origin['x'])<1
  assert abs(p.locator('section.calendar').bounding_box()['y']-y)<1
  assert value['x']+value['width']<=chosen['x']+1,(value,chosen)
  assert abs(value['y']+value['height']/2-chosen['y']-chosen['height']/2)<10
  if width==390:snap('year')
  print(width,amount())
  click('本月')
  p.wait_for_timeout(350)
 p.evaluate("""()=>{let b=JSON.parse(localStorage.getItem("bills.v1"))[0];
 localStorage.setItem("bills.v1",JSON.stringify([{...b,name:'Manual',price:15,category:'Subscription',currency:'USD',demo:false,renewal:'manual',frequency:'Monthly',nextDate:'2026-12-27',billingDay:27,isTrial:false,payments:[]}]))}""")
 p.reload()
 click('查看详情')
 click('已续费')
 p.wait_for_timeout(450)
 assert ledger()[0]['payments'][0]['due']=='2026-12-27'
 p.click('[data-page=alerts]')
 p.wait_for_selector(".exportAll")
 assert not p.locator(".alertItem").count()  # 34 days away, outside the 30-day feed
 with p.expect_download() as dl:p.click('.exportAll')
 assert '20270127T' in dl.value.path().read_text()
 p.click('.exportAll')
 p.click(".decision .cancel")
 p.wait_for_timeout(350)
 assert len(downloads)==1
 p.click('[data-page=stats]')
 click('设置预算')
 p.fill('.insights input','5')
 click('保存预算')
 p.wait_for_selector('.insights progress')
 assert '预计超支' in p.locator('.insights').inner_text()
 assert not errors,errors
 print('Calendar alignment, renewal, calendar download, duplicate guard and budget passed')
