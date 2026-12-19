"""Round-trip a visual gift in a second browser with no network or owner state."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect

out = Path("screens/postcards")
out.mkdir(parents=True, exist_ok=True)
url = Path("screens/Claw-World.html").resolve().as_uri()
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 args=["--disable-accelerated-2d-canvas", "--use-angle=swiftshader",
                                       "--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"])

    def open_page(w, h):
        page = browser.new_page(viewport=dict(width=w, height=h), reduced_motion="reduce")
        page.set_default_timeout(70000)
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.on("console", lambda m: print(m.text[:120]) if m.type == "error" else None)
        def offline(route):
            if route.request.url == url:
                route.continue_()
            else:
                errors.append(route.request.url[:100])
                route.abort()
        page.route("**/*", offline)
        page.goto(url)
        expect(page.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=90000)
        return page

    page = open_page(1366, 850)
    page.get_by_label("Zoom to Headquarters").click()
    page.locator(".window[data-room=engineering]").click()
    page.locator(".rail").get_by_text("Postcard", exact=True).click()
    photo = page.locator(".gift")
    save = photo.get_by_role("link", name="Save postcard PNG")
    expect(save).to_be_visible(timeout=45000)
    expect(photo.locator(".gift-globe")).to_be_disabled()
    page.screenshot(path=out / "give.jpg")
    with page.expect_download() as received:
        save.click()
    first = out / "first.png"
    received.value.save_as(first)
    raw = first.read_bytes()
    assert b"Claw World" in raw and b"sample6" not in raw and b"Release build" not in raw
    recipe = json.loads(subprocess.check_output([shutil.which("node"), "scripts/postcard.mjs", str(first)]))
    assert recipe == dict(kind="visual", version=1, design="engineering",
                          theme="Original", furniture="Original", crew="Claw")
    print("Postcard saved and decoded", len(raw), recipe)
    page.keyboard.press("Escape")
    expect(page.locator(".gift")).to_have_count(0)
    page.get_by_role("button", name="Edit room", exact=True).click()
    page.get_by_label("Room name", exact=True).fill("Not for visitors")
    page.get_by_label("Room name", exact=True).press("Tab")
    page.get_by_text("Make a room postcard", exact=True).click()
    expect(save).to_be_visible(timeout=45000)
    with page.expect_download() as renamed:
        save.click()
    second = out / "renamed.png"
    renamed.value.save_as(second)
    assert raw == second.read_bytes(), "A private room rename changed the public postcard"
    page.close()
    visitor = open_page(390, 844)
    visitor.locator("#editor").click()
    visitor.locator("#plus").click()
    field = visitor.get_by_label("Original Claw World postcard PNG")
    field.set_input_files(dict(name="bad.png", mimeType="image/png", buffer=raw[:-6]))
    expect(visitor.locator("#panel .warn[role=status]")).to_contain_text("original Claw World PNG")
    assert visitor.evaluate("localStorage.length === 0")
    field.set_input_files(first)
    gift = visitor.locator(".gift")
    expect(gift.locator("canvas[role=img]")).to_be_visible(timeout=45000)
    expect(gift).not_to_contain_text("Not for visitors")
    visitor.screenshot(path=out / "receive.jpg")
    assert visitor.evaluate("localStorage.length === 0")
    visitor.keyboard.press("Escape")
    expect(gift).to_have_count(0)
    assert visitor.evaluate("localStorage.length === 0")
    field.set_input_files(first)
    gift.get_by_role("button", name="Add disconnected room").click()
    saved = visitor.evaluate("JSON.parse(localStorage['atelier:sample:v1'])")
    assert len(saved["rooms"]) == 18
    copy = saved["rooms"][-1]
    assert copy["sources"] == [] and copy["type"] == "engineering" and copy["name"] == "Engineering"
    assert copy["key"] != next(r["key"] for r in saved["rooms"] if r["type"] == "engineering")
    assert not errors, errors
    print("PASS owner rename, broken PNG, preview, decline, explicit import, no network")
    browser.close()
