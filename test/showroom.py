"""Real first visit: no seeding, mock API, storage injection or live installation."""
import os
import sys
from pathlib import Path
import shutil
import socket
import subprocess
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

Path("screens").mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
origin = "http://127.0.0.1:" + str(port)
proc = subprocess.Popen(
    [shutil.which("node"), "hq/preview.mjs"],
    env=node_env(PORT=str(port)),
    stdout=subprocess.PIPE,
)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"],
        )
        a = b.new_page(viewport=dict(width=1280, height=720), reduced_motion="reduce")
        a.set_default_timeout(45000)
        errors = []
        a.on("pageerror", lambda e: errors.append(e.stack))
        a.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

        def guard(route):
            req = route.request
            if req.method == "GET" and req.url.startswith(origin + "/"):
                route.continue_()
            else:
                errors.append(req.url)
                route.abort()

        a.route("**/*", guard)
        a.goto(origin)
        expect(a.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=120000)
        expect(a.locator(".vista.illustrated")).to_have_count(int("--no-webgl" in sys.argv))
        expect(a.locator(".window")).to_have_count(17)
        expect(a.locator("aside")).to_be_hidden()
        assert a.evaluate("localStorage.length === 0")
        expect(a.locator(".window[data-room=engineering]")).to_have_attribute("data-state", "error")
        assert a.evaluate("document.documentElement.scrollHeight<=innerHeight+1")
        a.screenshot(path="screens/fresh.png")
        film = a.locator(".film-key")
        expect(film).to_be_visible()
        film.click()
        video = a.locator(".cinema video")
        expect(video).to_have_js_property("duration", 96, timeout=15000)
        video.evaluate("v=>{v.muted=true;v.currentTime=43;return v.play()}")
        a.wait_for_timeout(1000)
        assert video.evaluate("v=>v.currentTime") > 43
        a.get_by_role("button", name="Close film", exact=True).click()
        expect(video).to_have_js_property("paused", True)
        a.get_by_label("Zoom to Headquarters").click()
        expect(film).to_be_hidden()
        a.locator(".window[data-room=engineering]").click()
        expect(a.locator(".rail .reading")).to_have_text("Engineering · Error")
        a.keyboard.press("Escape")
        expect(a.locator(".window:visible")).to_have_count(8)
        a.keyboard.press("Escape")
        expect(a.locator(".window:visible")).to_have_count(17)
        a.locator("#replay").click()
        panel = a.locator("#night")
        expect(panel.locator(".tally strong")).to_have_text(["11", "1", "9"])
        rows = panel.locator(".option")
        expect(rows).to_have_count(11)
        for row, room in zip(rows.all(), [
            "Weather", "Research", "Engineering", "Research", "Engineering", "Home",
            "Library", "Weather", "Comms", "Research", "Engineering",
        ]):
            expect(row.locator("small")).to_contain_text(room)
        expect(panel.locator(".watch")).to_contain_text("Watch highlights")
        expect(panel.locator(".watch span")).to_have_text("≈ 42s")
        expect(panel.locator(".jump")).to_contain_text("Latest failure · 07:49")
        a.screenshot(path="screens/morning.png")
        panel.get_by_role("button", name="Highlights").click()
        slider = panel.locator("input")
        expect(slider).to_have_attribute("max", "17")
        expect(panel.get_by_text("Play", exact=True)).to_be_visible()
        expect(panel.locator(".caption")).to_contain_text("Recorded start")
        slider.press("End")
        expect(panel.locator(".caption")).to_contain_text("07:49")
        expect(panel.locator(".route")).to_have_text("Engineering")
        slider.press("ArrowLeft")
        expect(panel.locator(".caption")).to_contain_text("Recorded start")
        expect(panel.locator(".caption")).not_to_contain_text("Failed")
        expect(panel.locator(".caption")).not_to_contain_text("Delivery")
        expect(panel.locator("canvas.lit")).to_have_count(1, timeout=45000)
        a.screenshot(path="screens/highlights.png")
        panel.get_by_text("Summary", exact=True).click()
        panel.get_by_text("Failures only", exact=True).click()
        expect(slider).to_have_attribute("max", "1")
        expect(panel.locator(".caption")).to_contain_text("Recorded start")
        slider.press("ArrowRight")
        expect(panel.locator(".caption")).to_contain_text("07:49")
        expect(panel.locator(".caption")).to_contain_text("Run: Failed · Delivery: Not delivered")
        expect(panel.locator(".route")).to_have_text("Engineering")
        expect(panel.locator("canvas.lit")).to_have_count(1, timeout=45000)
        a.screenshot(path="screens/failures.png")
        expect(panel.locator(".location button")).to_be_in_viewport()
        panel.get_by_text("Summary", exact=True).click()
        a.set_viewport_size(dict(width=320,height=640))
        assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        expect(panel.locator(".jump")).to_be_in_viewport()
        a.screenshot(path="screens/morning-mobile.png")
        panel.locator(".jump").click()
        expect(panel.locator(".caption")).to_contain_text("07:49")
        expect(panel.locator(".caption")).to_contain_text("Run: Failed")
        expect(panel.locator("canvas.lit")).to_have_count(1, timeout=45000)
        assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        a.screenshot(path="screens/finish-mobile.png")
        panel.locator(".location button").click()
        expect(panel).not_to_be_visible()
        expect(a.locator(".detail h2")).to_have_text("Engineering")
        expect(a.locator(".detail .state")).to_have_text("Error")
        a.set_viewport_size(dict(width=1280,height=720))
        assert a.evaluate("localStorage.length === 0")
        a.get_by_role("button", name="Street model", exact=True).click()
        expect(a.locator(".exterior.furnished")).to_be_visible()
        expect(a.get_by_role("button", name="Quiet view", exact=True)).to_be_in_viewport()
        assert a.evaluate("document.documentElement.scrollHeight <= innerHeight+1")
        a.screenshot(path="screens/street.png")
        a.get_by_role("button", name="Quiet view", exact=True).click()
        expect(a.get_by_text("Leave quiet view")).to_be_in_viewport()
        a.screenshot(path="screens/quiet.png")
        a.keyboard.press("Escape")
        assert not errors, errors
        print("Fresh showroom · 11 routes, 11/1/9, Highlights, 07:49 failure and return OK")
        b.close()
finally:
    proc.terminate()
    proc.wait()
