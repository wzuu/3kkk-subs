from playwright.sync_api import sync_playwright
import os
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(locale="zh-CN",viewport={'width':390,'height':840})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:160]))
 p.goto(os.getenv('SITE','http://localhost:4412/'))
 def check(n):
  p.wait_for_timeout(750)
  if os.getenv('SCREEN_DIR'):p.screenshot(path=os.path.join(os.environ['SCREEN_DIR'],n+'.png'))
  for x in (320,360,390,430,768,1280):
   p.set_viewport_size({'width':x,'height':840})
   widths=p.evaluate("""()=>[document.body.scrollWidth,...Array.from(document.querySelectorAll('main,dialog,.settingsBody,dialog>form,.grid7,.summary,.money,.tool,.plain,.menu,.appPage')).filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(e=>[e.tagName,e.className,e.scrollWidth-e.clientWidth])]""")
   assert widths==[x],(n,x,widths)
   assert p.evaluate("Array.from(document.querySelectorAll('body,main,dialog,form,.settingsBody,.icons')).every(e=>getComputedStyle(e).scrollbarWidth==='none')")
  assert p.evaluate("""()=>{const e=document.querySelector('dialog>form')||document.scrollingElement;e.scrollTop=100;const ok=e.scrollHeight<=e.clientHeight||e.scrollTop>0;e.scrollTop=0;return ok}"""),n
  p.set_viewport_size({'width':390,'height':840})
  print(n)
 p.wait_for_selector('.start')
 check('welcome')
 p.click('text=保留演示')
 check('calendar')
 p.click('[aria-label="添加账单"]')
 check('edit')
 p.keyboard.press('Escape')
 for n in ('stats','alerts','me','account','notifications','payments','history','preferences','rates','data','privacy','terms','feedback','about','guide'):
  if not p.locator('[data-page='+n+']').count():p.click('[data-page=me]')
  p.click('[data-page='+n+']')
  if n=='account':p.click('text=注册')
  check(n)
  if n not in ('stats','alerts','me'):p.click('[aria-label=返回]');p.wait_for_selector('.menu')
 assert not errors,errors
 b.close()
