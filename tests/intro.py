"""Check loading motion and layout without waiting for world generation."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1] / "index.html").read_text().split('<div id="title"')[0]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('http://localhost/', lambda r: r.fulfill(body=html,content_type='text/html; charset=utf-8'))
    skies = set()
    for w,h in [(920,520),(390,820),(800,375)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.goto('http://localhost/')
        skies.add(page.locator('#roadIntro').evaluate("e=>e.style.getPropertyValue('--top')"))
        rig = page.locator('#roadIntro .rig').bounding_box()
        card = page.locator('#loading .load-card').bounding_box()
        assert rig['x']>=0 and rig['x']+rig['width']<=w and rig['y']+rig['height']<card['y']
        def motion():
            return page.eval_on_selector_all('#roadIntro .roll, #roadIntro .rim', 'els=>els.map(e=>getComputedStyle(e).transform)')
        before = motion()
        page.wait_for_timeout(280)
        after = motion()
        assert len(before)>5 and all(a!=b for a,b in zip(before,after))
    assert len(skies)==3 and not errors, (errors,skies)
    page.emulate_media(reduced_motion='reduce')
    assert set(motion())=={'none'}
    browser.close()
