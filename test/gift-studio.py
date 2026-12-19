"""An agent makes a postcard in the demo. A different, synthetic HQ opens it."""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
from contextlib import contextmanager
from playwright.sync_api import sync_playwright, expect
from isolated import node_env

node = shutil.which("node")
illustrated = "--no-webgl" in sys.argv
out = Path("screens/studio") / ("print" if illustrated else "3d")
out.mkdir(exist_ok=True, parents=True)
errors = []


@contextmanager
def server(script):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    process = subprocess.Popen([node, script], stdout=subprocess.PIPE, env=node_env(PORT=str(port)))
    try:
        assert process.stdout.readline()
        yield f"http://127.0.0.1:{port}/", str(port)
    finally:
        process.terminate()
        process.wait(timeout=10)


def open_page(browser, base, url, private=False):
    page = browser.new_page(viewport=dict(width=1366, height=820), reduced_motion="reduce")
    page.set_default_timeout(45000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

    def guard(route):
        req = route.request
        if req.method == "GET" and req.url.startswith(base) and (
            not req.url.endswith(("/discover", "/design", "/state")) or
            (private and req.url == base + "state")
        ):
            route.continue_()
        else:
            errors.append(req.url)
            route.abort()
    page.route("**/*", guard)
    page.goto(url)
    return page


def ready(dialog):
    expect(dialog.locator("a[href]")).to_be_visible(timeout=45000)
    expect(dialog.locator("canvas[role=img]")).to_be_visible()
    expect(dialog.locator(".gift-globe")).to_be_disabled()
    expect(dialog.locator(".studio-status")).to_contain_text("Illustration" if illustrated else "1,200")


def save(dialog, file):
    ready(dialog)
    with dialog.page.expect_download() as download:
        dialog.get_by_role("link", name="Save postcard PNG").click()
    download.value.save_as(file)
    return json.loads(subprocess.check_output([node, "scripts/postcard.mjs", str(file)], env=node_env()))


def verify(page, key):
    expect(page.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=60000)
    expect(page.locator(".rail .reading")).to_have_text("Gateway · Not linked")
    room = page.evaluate("key => JSON.parse(localStorage[key]).rooms.at(-1)", key)
    assert room["type"] == "gateway" and room["sources"] == []
    assert (room["theme"], room["furniture"], room["crew"]) == ("Lagoon", "Record player", "Robot")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 # Pin the PNG compositor for byte comparisons. Keep
                                 # real 3D and fallback room paths separate.
                                 args=["--disable-accelerated-2d-canvas", "--use-angle=swiftshader",
                                       "--disable-webgl" if illustrated else "--enable-unsafe-swiftshader"])
    png = out / "gateway.png"
    with server("hq/preview.mjs") as (base, port):
        command = [node, "scripts/gift.mjs", "home", "Honey", "Reading bench", "Ant"]
        gift = json.loads(subprocess.check_output(command, env=node_env(PORT=port)))
        assert gift["preview"] == base + "atelier" + gift["fragment"]
        a = open_page(browser, base, gift["preview"])
        studio = a.locator(".studio")
        assert save(studio, out / "home.png") == gift["visual"]
        for w, h in [(1366, 820), (320, 568), (550, 315), (667, 375), (740, 600), (844, 390), (390, 844)]:
            a.set_viewport_size(dict(width=w, height=h))
            assert studio.evaluate("s => s.scrollWidth === s.clientWidth"), (w, h)
            a.screenshot(path=out / f"gift-{w}.png")
        assert a.evaluate("localStorage.length === 0")
        studio.get_by_text("Surprise me").click()
        expect(studio.get_by_role("combobox", name="Room", exact=True)).not_to_have_value("home")
        # Replace the whole recipe while the old picture is still rendering.
        assert studio.evaluate("""s => {
          const fields = [...s.querySelectorAll('select')]
          for (const [i, v] of ['gateway','Lagoon','Record player','Robot'].entries()) {
            fields[i].value = v
            fields[i].dispatchEvent(new Event('change', {bubbles: true}))
          }
          return !s.querySelector('a[href]') && s.querySelector('.studio-form > button').disabled
        }""")
        assert save(studio, png) == dict(version=1, kind="visual", design="gateway", theme="Lagoon",
                                         furniture="Record player", crew="Robot")
        studio.get_by_text("Start over").click()
        assert save(studio, out / "again.png") == gift["visual"]
        assert (out / "again.png").read_bytes() == (out / "home.png").read_bytes()
        assert a.evaluate("localStorage.length === 0")
        a.keyboard.press("Escape")
        expect(studio).to_have_count(0)
        a.wait_for_function("() => !location.hash")
        a.evaluate("location.hash = '#gift/home/PRIVATE/%/%20'")
        expect(studio.locator(".studio-error")).to_be_visible()
        expect(studio).not_to_contain_text("PRIVATE")
        expect(studio.locator("a,select")).to_have_count(0)
        a.keyboard.press("Escape")
        expect(studio).to_have_count(0)
        a.wait_for_function("() => !location.hash")
        assert a.evaluate("localStorage.length === 0")
        a.emulate_media(reduced_motion="no-preference")
        a.evaluate("location.hash = '#gift'")
        a.wait_for_function("""() => document.querySelector('.studio .gift-snow')
            ?.getContext('2d').getImageData(0,0,600,600).data.some(x => x)""")
        a.emulate_media(reduced_motion="reduce")
        expect(studio.locator(".gift-globe")).to_be_disabled(timeout=15000)
        studio.get_by_role("combobox", name="Crew", exact=True).select_option("Claw")
        a.keyboard.press("Escape")
        expect(studio).to_have_count(0)
        a.close()
        print("PASS CLI to studio, reset, stale download guard, malformed link, escape and seven widths")

    # Neither a link nor a declined gift can modify a private layout.
    with server("test/fixture-hq.mjs") as (base, _):
        b = open_page(browser, base, base + "atelier" + gift["fragment"], private=True)
        expect(b.locator("#welcome")).to_be_visible()
        expect(b.locator(".studio")).to_have_count(0)
        b.locator("#plus").click()
        enter = b.get_by_role("button", name="Postcard studio")
        enter.click()
        studio = b.locator(".studio")
        expect(studio).to_contain_text("Private HQ")
        # Same preset yields the same bytes, whatever the contents of the owner's HQ.
        assert save(studio, out / "private.png") == gift["visual"]
        assert (out / "private.png").read_bytes() == (out / "home.png").read_bytes()
        b.keyboard.press("Escape")
        expect(enter).to_be_focused()
        assert b.evaluate("localStorage.length === 0")
        field = b.get_by_label("Original Claw World postcard PNG")
        field.set_input_files(png)
        accept = b.get_by_role("button", name="Add disconnected room")
        expect(accept).to_be_enabled(timeout=45000)
        assert b.evaluate("localStorage.length === 0")
        accept.click()
        verify(b, "atelier:local:v1")
        b.close()
        print("PASS synthetic HQ ignores links, yields identical bytes and opens unlinked Gateway")

    # A standalone file accepts the same recipe. Concurrent edits survive.
    file = Path("screens/Claw-World.html").resolve().as_uri()
    c = open_page(browser, file, file + "#gift/gateway/Lagoon/Record%20player/Robot")
    studio = c.locator(".studio")
    ready(studio)
    assert c.evaluate("localStorage.length === 0")
    c.evaluate("localStorage['atelier:sample:v1'] = 'another tab'")
    accept = studio.get_by_role("button", name="Add disconnected room")
    accept.click()
    expect(studio.locator(".studio-status")).to_contain_text("another tab")
    assert c.evaluate("localStorage['atelier:sample:v1'] === 'another tab'")
    c.evaluate("localStorage.removeItem('atelier:sample:v1')")
    accept.click()
    verify(c, "atelier:sample:v1")
    assert c.evaluate("JSON.parse(localStorage['atelier:sample:v1']).rooms.length === 18")
    c.close()
    browser.close()
    assert not errors, errors
    print("PASS portable preview, conflict protection, explicit acceptance and room entry")
