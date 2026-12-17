"""Open the self-contained showroom with no WebGL, network or saved settings."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

url = Path("screens/Claw-World.html").resolve().as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--disable-webgl"],
    )
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))

    def guard(route):
        if route.request.url == url:
            route.continue_()
        else:
            errors.append(route.request.url)
            route.abort()

    page.route("**/*", guard)
    page.goto(url)
    expect(page.locator("#panorama[data-ready=yes] .vista.illustrated")).to_be_visible()
    building = page.locator(".vista.illustrated > canvas")
    for width, height in [(1440, 860), (390, 844), (667, 375), (320, 640), (900, 780)]:
        page.set_viewport_size({"width": width, "height": height})
        expect(page.locator(".window:visible")).to_have_count(17)
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        assert building.evaluate("""canvas => {
            const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
            let lights = 0
            for (let i = 0; i < data.length; i += 16) if (data[i] > 190 && data[i + 1] > 100) lights++
            return lights > 160
        }""")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.screenshot(path="screens/illustrated-" + str(width) + ".png")
        covered = page.locator(".window").evaluate_all("""tiles => tiles.filter(tile => {
            const b = tile.getBoundingClientRect()
            const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
            return hit?.closest('.window') !== tile
        }).map(t => t.title)""")
        assert not covered, (width, covered)
        window = page.locator(".window[data-room=engineering]")
        window.click()
        expect(page.locator(".window:visible")).to_have_count(8)
        window.click()
        expect(page.locator(".rail .reading")).to_have_text("Engineering · Error")
        page.keyboard.press("0")
    page.locator("#replay").click()
    page.locator("#night .jump").click()
    expect(page.locator("#night canvas.lit.illustration")).to_be_visible()
    page.locator("#night input").press("ArrowLeft")
    expect(page.locator("#night canvas.lit.illustration")).to_be_visible()
    expect(page.locator("#night .caption")).not_to_contain_text("Failed")
    assert page.evaluate("localStorage.length === 0")
    assert not errors, errors
    browser.close()
    print("Illustrated HQ, 17 hit targets, 5 layouts, room focus and seeking without WebGL OK")
