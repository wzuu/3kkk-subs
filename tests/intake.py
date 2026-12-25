from playwright.sync_api import sync_playwright
import os,json,datetime
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},locale='zh-CN',timezone_id="Asia/Shanghai",service_workers='block')
 p.set_default_timeout(25000)
 p.clock.set_fixed_time(datetime.datetime.fromisoformat('2026-12-24T12:00:00+08:00'))
 errs=[];calls=[]
 p.on('pageerror',lambda e:errs.append(str(e)))
 def mock(route):
  req=route.request
  assert req.headers['authorization']=='Bearer test-only-placeholder'
  calls.append(req.url)
  if req.method=='GET': result={'data':[{'id':'test-model'}]}
  else:
   prompt=req.post_data_json['messages'][0]['content']
   if isinstance(prompt,list):assert prompt[1]['image_url']['url'].startswith('data:image/jpeg;base64,')
   result={'choices':[{'message':{'content':json.dumps({'bills':[dict(name='Netflix',price=120,currency='CNY',frequency='Yearly',nextDate='2026-12-31'),dict(name='Spotify',price=9.99,currency='EUR',frequency='Monthly',nextDate='2027-01-05')]})}}]}
  route.fulfill(json=result,headers={'Access-Control-Allow-Origin':'*'})
 p.route('https://provider.invalid/**',mock)
 p.add_init_script("""window.SpeechRecognition=class{start(){this.onresult({results:[[{transcript:'Netflix 120元'}]]});this.onend()}abort(){}stop(){}}""")
 def click(s):p.get_by_text(s,exact=True).first.click()
 def snap(name):
  p.wait_for_timeout(480)
  if os.getenv('SCREEN_DIR'):p.screenshot(path=os.path.join(os.environ['SCREEN_DIR'],name+'.png'))
 p.goto(os.getenv('SITE','http://localhost:4412/'))
 click('从空白开始')
 p.click('.addFloat');p.wait_for_selector('#billForm')
 p.select_option('.anchor select','last')
 p.fill('.timing input[type=date]','2026-01-31')
 p.wait_for_selector('text=2026-02-28')
 snap('last');p.click('[aria-label=选择图标]');snap('icons');p.click('.iconTop .minor')
 p.keyboard.press('Escape');p.click('.decision .accept')
 p.wait_for_selector('.island')
 assert not p.locator('.island .truncate').count()
 assert all(not any(c.isalpha() for c in t) for t in p.locator('.island [role=tab]').all_text_contents())
 p.click('[data-page=me]');assert not p.locator('[data-page=account]').count()
 p.click('[data-page=rates]');p.locator('.tool select').first.select_option('CNY')
 p.click('[aria-label=返回]');p.click('[data-page=ai]')
 p.fill('input[type=url]','https://provider.invalid/v1')
 p.fill('.ai input[type=password]','test-only-placeholder')
 click('获取模型列表');p.select_option('.ai select','test-model')
 p.locator('.ai input[type=checkbox]').first.check()
 click('测试连接');p.wait_for_selector('text=文本连接成功')
 p.locator('.ai input[type=checkbox]').last.check()
 p.locator('.ai input[type=password]').last.fill('vault test password')
 click('保存配置');p.wait_for_selector('text=已保存，点击')
 assert 'test-only-placeholder' not in p.evaluate('JSON.stringify(localStorage)')
 p.reload();p.fill('.ai input[type=password]','vault test password');click('解锁');p.wait_for_selector('text=已解锁')
 snap('aiconfig');p.click('[aria-label=返回]');p.click('.addFloat');snap('intake')
 click('语音识别');click('开始听写')
 assert p.locator('.intake textarea').input_value()=='Netflix 120元'
 click('返回');click('图片识别')
 p.set_input_files('.intake input[type=file]',dict(name='test.png',mimeType='image/png',buffer=p.screenshot()))
 p.wait_for_selector('.intake img');assert len(calls)==2
 click('确认识别');p.wait_for_selector('.review');assert len(calls)==3
 click('返回');click('返回');click('文本识别');p.fill('.intake textarea','每年12月31日 Netflix 120元')
 click('确认识别');p.wait_for_selector('.review');snap('review')
 assert p.locator('.review').count()==2
 click('确认添加 (2)');p.wait_for_selector('dialog',state='detached')
 p.click('[data-page=calendar]');p.wait_for_selector('.amount')
 assert p.locator('.amount').get_attribute('aria-label')=='¥120.00'
 click('未来12个月')
 p.wait_for_selector('.approx')
 p.click('[data-page=stats]')
 p.wait_for_selector('.statHead')
 assert 'CN¥' not in p.locator('body').inner_text()
 p.click('[data-page=me]');p.click('[data-page=ai]')
 click('清除配置');p.click('.decision .accept');p.click('[aria-label=返回]');p.click('.addFloat');p.wait_for_selector('#billForm')
 assert not errs,errs
 print('AI mock, privacy, date, batch, currency and reset passed')
 b.close()
