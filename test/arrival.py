"""Exercise a real cold showroom while room assembly is deliberately held up."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

url = Path("screens/Claw-World.html").resolve().as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(
        viewport={"width": 1366, "height": 768}, offline=True, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.set_default_timeout(60000)
    # Keep the street and fonts intact. Hold just the asynchronous load at
    # createRoom's entry until the owner has already used the building.
    page.add_init_script("""(() => {
        const load = document.fonts.load.bind(document.fonts)
        const pause = new Promise(resolve => {window.releaseRooms = resolve})
        document.fonts.load = (...args) => document.querySelector('.vista .window')
          ? pause.then(() => load(...args)) : load(...args)
    })()""")
    page.goto(url)
    ready = page.locator("#panorama[data-ready=yes]")
    pictures = page.locator(".window .miniature:visible")
    labels = page.locator(".window.priority")
    expect(pictures).to_have_count(17, timeout=30000)
    expect(labels).to_have_count(1)
    expect(labels).to_have_accessible_name("Engineering · Error")
    assert pictures.evaluate_all("""items => items.every(el =>
        getComputedStyle(el).backgroundImage.startsWith('url("data:image/webp'))""")
    assert len(set(pictures.evaluate_all("items=>items.map(el=>el.style.backgroundPosition)"))) == 17
    page.screenshot(path="screens/arriving.png")
    page.get_by_label("Zoom to Headquarters").click()
    expect(pictures).to_have_count(8)
    page.keyboard.press("Escape")
    page.get_by_role("button", name="1 failed run · 4 rooms · Review Engineering").click()
    expect(pictures).to_have_count(1)
    activity = page.get_by_role("button", name="Activity", exact=True)
    expect(activity).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("#panel")).to_contain_text("Release build")
    page.keyboard.press("Escape")
    page.evaluate("releaseRooms()")
    ready.wait_for()
    expect(pictures).to_have_count(0)
    expect(page.locator(".rail .reading")).to_have_text("Engineering · Error")
    # The interrupted building and floor must finish on demand without
    # replacing the focus or installing ghosts from cancelled loads.
    page.keyboard.press("Escape")
    ready.wait_for()
    expect(page.locator(".window:visible")).to_have_count(8)
    page.keyboard.press("0")
    ready.wait_for()
    expect(page.locator(".window:visible")).to_have_count(17)
    expect(pictures).to_have_count(0)
    page.get_by_role("button", name="Quiet view").click()
    expect(page.locator("#source")).to_be_hidden()
    assert page.evaluate("localStorage.length === 0")
    assert not errors, errors
    browser.close()
    print("Early windows, keyboard review before 3D, cancelled views and return OK")
