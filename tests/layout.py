from playwright.sync_api import sync_playwright
import os
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
 for lang in ['zh-CN','en-US']:
  p=b.new_page(locale=lang,viewport={'width':390,'height':844})
  p.set_default_timeout(25000)
  p.goto(os.getenv('SITE','http://localhost:4412/'))
  p.locator('.startOptions button').first.click()
  p.wait_for_selector('.fullBar [role=tab]')
  tabs=p.locator('.fullBar [role=tab]')
  assert tabs.count()==4
  box=tabs.first.bounding_box()
  x=box['x']+box['width']/2;y=box['y']+box['height']/2
  p.mouse.move(x,y);p.mouse.down()
  p.mouse.move(x+box['width']*1.5,y,steps=8)
  assert all(not any(ch.isalpha() for ch in text) for text in tabs.all_text_contents())
  assert all(t.get_attribute('aria-label') for t in tabs.all())
  p.mouse.up()
  p.click('.addFloat')
  p.wait_for_selector('#billForm')
  p.wait_for_timeout(400)
  for width in [320,360,390,430]:
   p.set_viewport_size({'width':width,'height':844})
   if lang=='en-US':p.evaluate("document.documentElement.classList.add('dark')")
   if os.getenv('SCREEN_DIR') and width in (320,390):p.screenshot(path=os.path.join(os.environ['SCREEN_DIR'],lang+str(width)+'.png'))
   widths=p.evaluate("""()=>[...document.querySelectorAll('#billForm,.identityCard,.timing,.heroInput,.dateLine,.timing>label,.giftRow label,.notesGroup label,.identityCard .plain button')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className)""")
   assert not widths,(lang,width,widths)
   assert len(set(p.evaluate("""()=>Array.from(document.querySelectorAll('.formGroup'),el=>el.offsetLeft)""")))==1
  print(lang,'layout and drag passed')
  p.close()
 b.close()
