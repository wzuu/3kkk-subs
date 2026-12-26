"""Run against node tests/local.mjs --serve after npm run build."""
import os
import shutil
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"])
    page = browser.new_page(locale="zh-CN", viewport={"width": 390, "height": 844})
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(os.getenv("SITE", "http://localhost:4412/"))
    root = page.locator(".appRoot")

    def resize(width, height):
        page.set_viewport_size({"width":width,"height":height})
        mode = "split" if width >= 740 and width > height else "compact"
        expect(root).to_have_attribute("data-layout", mode)
        page.wait_for_timeout(150)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for el in page.locator('.calendar,.upcoming,.selectedDay,.settingsBody,dialog[open],.start').all():
            rect = el.bounding_box()
            if rect:
                assert rect["x"] >= -1 and rect["x"] + rect["width"] <= width + 1, (width,rect)

    page.get_by_text("保留演示").click()
    page.get_by_label("下个月",exact=True).click()
    month = page.locator(".month h2").inner_text()
    resize(844,390)
    expect(page.locator(".month h2")).to_have_text(month)
    page.locator(".day:not(.outside)").nth(9).click()
    expect(page.locator(".selectedDay h2")).to_contain_text("10日")
    expect(page.locator("dialog[open]")).to_have_count(0)
    resize(1024,1366)
    expect(page.locator(".selectedDay")).to_have_count(0)
    page.locator(".day:not(.outside)").nth(9).click()
    expect(page.locator(".panel-day")).to_be_visible()
    resize(1366,1024)
    expect(page.locator(".panel-day")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("dialog[open]")).to_have_count(0)
    expect(page.locator(".selectedDay h2")).to_contain_text("10日")
    page.evaluate("window.scrollTo(0,0)")
    page.get_by_label("添加账单",exact=True).click()
    title = page.locator(".heroInput input").first
    title.fill("Keep this draft")
    for size in [(390,844),(740,360),(1024,1366),(1440,900),(360,740)]:
        resize(*size)
        expect(title).to_have_value("Keep this draft")
    page.reload()
    for name in ("stats","alerts","me","calendar"):
        page.locator(f'.island [data-page="{name}"]').click()
        expect(root).to_have_attribute("data-screen", name)
        for size in [(768,1024),(1024,768),(844,390),(390,844)]:
            resize(*size)
            expect(root).to_have_attribute("data-screen", name)
    assert not errors, errors
    print("Rotation, selected day, draft and navigation passed")
    browser.close()
