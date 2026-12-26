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
    resize(844,390)
    for screen in ("calendar", "stats", "alerts", "me"):
        page.locator(f'.island [data-page="{screen}"]').click()
        expect(root).to_have_attribute("data-screen",screen)
        panes = page.locator(".calendarOverview,.calendarAgenda,.splitPane")
        expect(panes).to_have_count(2)
        for index in (0,1):
            pane = panes.nth(index)
            other = panes.nth(1-index)
            before = other.evaluate("el=>el.scrollTop")
            assert pane.evaluate("el=>{el.scrollTop=60;return el.scrollTop>0 || el.scrollHeight<=el.clientHeight}")
            assert other.evaluate("el=>el.scrollTop")==before
            assert page.evaluate("scrollY===0 && document.documentElement.scrollHeight===innerHeight")
            pane.evaluate("el=>el.scrollTop=0")
        if screen=="stats":
            insights=page.locator(".insights")
            expect(insights).to_contain_text("本月预算")
            page.locator(".bars button").nth(1).click()
            expect(insights).not_to_contain_text("本月预算")
            page.get_by_text("年度",exact=True).click()
            expect(insights).to_contain_text("年度预算")
            expect(page.locator(".outlook")).to_contain_text("年度待付")
            expect(insights).to_contain_text(page.locator(".statHead strong").inner_text())
            page.get_by_text("月度",exact=True).click()
            expect(insights).to_contain_text("本月预算")
    page.locator(".menu [data-page=preferences]").first.click()
    page.locator(".pageTitle.sub").wait_for()
    for theme in ("深色","浅色"):
        page.get_by_text(theme,exact=True).first.click()
        page.wait_for_timeout(350)
        assert page.evaluate("""new Set(Array.from(document.querySelectorAll("html,main,.pageTitle.sub"),el=>getComputedStyle(el).backgroundColor)).size===1""")
    assert not errors, errors
    print("Rotation, selected day, draft and navigation passed")
    browser.close()
