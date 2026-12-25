from playwright.sync_api import sync_playwright
import os,json,datetime
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},locale='zh-CN',timezone_id="Asia/Shanghai",service_workers='block')
 p.set_default_timeout(25000)
 p.clock.set_fixed_time(datetime.datetime.fromisoformat('2026-12-24T12:00:00+08:00'))
 p.goto(os.getenv('SITE','http://localhost:4412/'))
 p.click('text=保留演示')
 p.wait_for_selector('.entry')
 p.evaluate("""rates=>{
 let bills=JSON.parse(localStorage.getItem("bills.v1"))
 let rows=['Spotify','ChatGPT Plus Subscription','超长名称测试 Very Long Subscription Service'].map((name,i)=>({...bills[i],name,price:[11.99,20,5666][i],currency:i===2?'CNY':'USD',category:'Subscription',isTrial:false,nextDate:'2026-12-24',billingDay:24,demo:false,icon:'custom',color:'#537aff'}))
 localStorage.setItem('bills.v1',JSON.stringify(rows))
 localStorage.setItem('3kkk.preferences',JSON.stringify({base:'CNY',date:'2026-12-24',rates:{...rates,CNY:6.703,USD:1},manual:{},auto:false}))
 }""",json.load(open('src/rates.json'))['rates'])
 p.reload()
 p.wait_for_selector('.entryName')
 for width in [320,375,390,430]:
  p.set_viewport_size({'width':width,'height':844})
  p.wait_for_timeout(250)
  assert p.evaluate("""()=>[...document.querySelectorAll('.row.entry button>b,.row.entry button>b small,.entryName')].every(e=>getComputedStyle(e).whiteSpace==='nowrap' && (e.matches('.entryName')||e.scrollWidth<=e.clientWidth+1))""")
  assert p.locator('.entry button>b small').count()==2
  assert p.evaluate("""()=>[...document.querySelectorAll('.row.entry button:first-child')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
  print(width,'passed')
  if width==390 and os.getenv('SCREEN_DIR'):p.locator('.row.entry').nth(1).screenshot(path=os.environ['SCREEN_DIR']+'/charge.png')
 p.evaluate('scrollTo(0,0)')
 p.locator('[data-page=alerts]').dispatch_event('click')
 p.wait_for_selector('.todayTotal')
 p.wait_for_timeout(450)
 assert '3 笔扣款' in p.locator('.todayTotal').inner_text()
 if os.getenv('SCREEN_DIR'):p.screenshot(path=os.environ['SCREEN_DIR']+'/today.png',clip={'x':0,'y':0,'width':430,'height':410})
 print(p.locator('.todayTotal').inner_text())
