import os,secrets,sys
from playwright.sync_api import sync_playwright
w=sync_playwright().start()
b=w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
url=os.getenv('SITE','http://localhost:4412/')
name='qa-'+secrets.token_hex(7)
pwd=secrets.token_urlsafe(25)
def create():
 ctx=b.new_context(locale='en-US',viewport={'width':375,'height':810})
 p=ctx.new_page()
 p.set_default_timeout(35000)
 p.on('pageerror',lambda err: print('error',str(err)[:90]))
 p.on('response',lambda r: print('response',r.url.split('/')[-1],r.status) if '/api/' in r.url else None)
 p.on('dialog',lambda d:d.accept())
 p.goto(url)
 p.wait_for_selector('.start')
 return p
def account(p):
 if p.locator('.start').count():p.click('.loginLink')
 else:
  if p.locator('.island.folded').count():p.click('.miniBar button')
  p.click('[data-page=me]')
  p.click('[data-page=account]')
def login(p,new=False):
 if new:p.click('text=Keep demo')
 assert url.startswith('http://localhost:')
 p.evaluate('''async ([handle,password,newUser])=>{
 const r=await fetch('/api/'+(newUser?'register':'login'),{method:'POST',headers:{'Content-Type':'application/json','X-3KKK':'1'},body:JSON.stringify({handle,password})})
 if(!r.ok)throw Error('fixture')
 const user=(await r.json()).user; if(newUser){const v=await fetch('/api/save',{method:'POST',headers:{'Content-Type':'application/json','X-3KKK':'1'},body:JSON.stringify({uid:user.id,revision:0,bills:JSON.parse(localStorage.getItem('bills.v1'))})}); if(!v.ok) throw Error('fixture save')} localStorage.setItem('3kkk.active',JSON.stringify(user))
 }''',[name,pwd,new])
 p.reload()
 p.wait_for_selector('dialog',state='detached')
 p.wait_for_selector('.entry')
p=create()
try:
 login(p,True)
 print('registered')
 q=create();login(q)
 print('signed in second',q.locator('.entry').count())
 if os.getenv('TEST_CONFLICT'):
  q.context.set_offline(True)
  q.locator('.entry .paid').nth(1).click()
  q.wait_for_selector('.stateLine')
  with p.expect_response('**/api/save'):
   p.click('.entry .paid')
  with q.expect_response('**/api/pull'):
   q.context.set_offline(False)
  account(q)
  q.click('text=Use cloud version')
  q.wait_for_timeout(700)
  q.click('[aria-label=Back]');q.click('[data-page=calendar]')
  assert p.locator('.amount').text_content()==q.locator('.amount').text_content()
  print('offline conflict resolved')

 with p.expect_response('**/api/save'):
  p.click('.entry .paid')
 p.wait_for_timeout(1100)
 account(q)
 q.wait_for_selector(".accountLinks")
 with q.expect_response("**/api/pull"):
  q.click("text=Sync now")
 q.wait_for_timeout(1500)
 q.click('[aria-label=Back]');q.click('[data-page=calendar]')
 print('synced',p.locator('.amount').inner_text(),q.locator('.amount').inner_text())
 assert p.locator('.amount').text_content()==q.locator('.amount').text_content()
 account(q)
 q.click('text=Account security')
 q.fill('input[placeholder="Current password"]',pwd)
 q.click('text=Delete account')
 q.click('.decision .accept')
 q.wait_for_selector('.start')
 print('account deleted')
except Exception as err:
 print(str(err)[:400])
 print(p.locator('[role=alert]').all_text_contents())
 try:
  print('cleanup',p.evaluate("""async password=>{const r=await(await fetch('/api/session')).json();if(!r.user)return 'none';return (await fetch('/api/delete',{method:'POST',headers:{'Content-Type':'application/json','X-3KKK':'1'},body:JSON.stringify({password,uid:r.user.id})})).status}""",pwd))
 finally:raise
finally:b.close();w.stop()
