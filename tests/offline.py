"""Exercise cold route imports from the installed cache in an isolated guest context."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    b = w.chromium.launch(executable_path=os.getenv('CHROME_PATH',None if os.getenv('CI') else '/usr/bin/chromium'), args=['--disable-webgl','--no-sandbox'])
    p = b.new_page(locale='zh-CN', viewport={'width':390,'height':844})
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.goto(os.getenv('SITE','http://localhost:4412/'))
    p.click('text=保留演示')
    p.wait_for_selector('.entry')
    seen = p.evaluate('performance.getEntriesByType("resource").map(x=>x.name)')
    assert not any('/assets/'+chunk+'-' in path for chunk in ('Editor','account','finance','intake','BillPanel') for path in seen)
    p.evaluate('''async () => {
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener("controllerchange", resolve, {once:true}))
    }''')
    paths = p.evaluate('async()=>Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))')
    assert not any(path.startswith('/api/') for group in paths for path in group)
    print('Shell loaded without secondary views. Cached files:', sum(map(len,paths)))
    p.context.set_offline(True)
    p.reload()
    p.wait_for_selector('.entry')
    p.click('.addFloat')
    p.click('[aria-label=选择图标]')
    p.wait_for_selector('.matches')
    count = p.evaluate("""async()=>{const faces=[...document.fonts].filter(x=>x.family==='SubsBrands');await Promise.all(faces.map(x=>x.load()));return faces.length}""")
    assert count==4, count
    if os.getenv('SCREEN_DIR'):
        p.screenshot(path=os.path.join(os.environ['SCREEN_DIR'],'offline-icons.png'))
    p.click('.iconTop button[type=button]')
    p.click('.glassClose')
    p.click('[data-page=stats]')
    p.wait_for_selector('.statHead')
    p.click('[data-page=alerts]')
    p.wait_for_selector('.eventLine')
    p.click('[data-page=me]')
    p.click('[data-page=ai]')
    p.wait_for_selector('.ai')
    assert not errors, errors
    print('Offline calendar, editor, fonts, stats, reminders and AI settings passed')
    b.close()
