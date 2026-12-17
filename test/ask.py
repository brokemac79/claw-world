"""Synthetic Activity only. Intercept all clipboard writes and all state reads."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import time

from isolated import node_env
from playwright.sync_api import expect, sync_playwright


def exercise(browser, origin, demo):
    page = browser.new_page(viewport=dict(width=320, height=568), is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    errors, reads = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.copies = []
      Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
        async writeText(text) {
          if (window.deny) throw Error()
          copies.push(text)
        }
      }})""")
    now = int(time.time() * 1000)
    failure = dict(id="PRIVATE-run", job="PRIVATE-job", name="PRIVATE-name", end=now-60000,
                   result="error", delivery="delivered")
    state = dict(jobs=[dict(id=failure["job"], name=failure["name"])], runs=[failure], ok=True)

    def guard(route):
        req = route.request
        if (req.method != "GET" or not req.url.startswith(origin + "/")
                or any(s in req.url for s in ("?", "PRIVATE", "/design", "/discover", "/ledger"))
                or (demo and req.url == origin + "/state")):
            errors.append(req.url)
            route.abort()
        elif req.url == origin + "/state":
            reads.append(time.monotonic())
            t = int(time.time() * 1000)
            route.fulfill(json=dict(time=t, serverTime=t, activity=dict(time=t, staff=[]), **state))
        else:
            route.continue_()

    page.route("**/*", guard)
    if not demo:
        # A faults-only room loses the failure on recovery. Link this fixture
        # directly so the same drawer can show the full transition.
        page.goto(origin + "/atelier")
        page.evaluate("""async () => {
          const {room} = await import('/atelier/catalogue.js')
          const r = room('engineering')
          r.sources = ['job:PRIVATE-job']
          localStorage['atelier:local:v1'] = JSON.stringify({version:1,rooms:[r],extras:[]})
        }""")
        page.reload()
        reads.clear()
    page.goto(origin + "/atelier#attention")
    page.get_by_role("button", name="Activity", exact=True).tap()
    drawer = page.locator("#drawer")
    ask = drawer.locator(".ask-local")
    copy = ask.get_by_role("button", name="Copy prompt")
    preview = ask.locator("summary")
    field = ask.get_by_role("textbox")
    status = ask.get_by_role("status")
    expect(copy).to_be_in_viewport(ratio=1)
    expect(ask).to_contain_text("Nothing is sent")
    preview.tap()
    assert field.evaluate("t=>t.readOnly")
    text = field.input_value()
    assert text.startswith("Simulated demo" if demo else "Private snapshot")
    assert all(s not in text for s in ("PRIVATE", "http", "127.0", "Release build", "Repairs"))
    assert page.evaluate("copies") == []
    assert drawer.evaluate("d=>d.scrollWidth <= d.clientWidth")
    # Clipboard must not trust strings from the DOM, even the preview field.
    field.evaluate("t=>t.value='PRIVATE-tampered'")
    copy.tap()
    expect(status).to_contain_text("Copied")
    assert page.evaluate("copies") == [text]
    preview.tap()
    page.evaluate("window.deny = true")
    copy.focus()
    page.keyboard.press("Enter")

    def selected():
        expect(field).to_be_focused()
        assert field.evaluate("t=>t.selectionStart===0 && t.selectionEnd===t.value.length")

    selected()
    assert field.input_value() == text
    expect(status).to_contain_text("Text selected")
    expect(field).to_be_in_viewport(ratio=1)
    page.screenshot(path="screens/ask-" + ("demo" if demo else "private") + ".png")
    if not demo:
        field.evaluate("t=>t.setSelectionRange(3,12,'backward')")
        selection = "t=>[t.selectionStart,t.selectionEnd,t.selectionDirection,t.scrollTop]"
        original = field.evaluate(selection)
        assert original[:2] == [3, 12], original
        with page.expect_response(origin + "/state", timeout=16000):
            page.wait_for_timeout(25)
        assert field.evaluate(selection) == original
        # An unrelated change must not reset a manual selection or scroll.
        state["jobs"][0]["name"] = "PRIVATE-renamed"
        expect(drawer.locator(".room-signal")).to_contain_text("PRIVATE-renamed", timeout=16000)
        expect(field).to_be_focused()
        actual = field.evaluate(selection)
        assert actual == original, (actual, original)
        assert page.evaluate("copies") == [text]
        page.keyboard.press("Tab")
        expect(ask.locator(".ask-select")).to_be_focused()
        page.keyboard.press("Space")
        selected()
        state["runs"].append(dict(failure, id="PRIVATE-new", result="ok", end=now-5000,
                                  delivery="not-delivered"))
        expect(status).to_contain_text("Evidence changed", timeout=16000)
        selected()
        expect(field).to_be_in_viewport()
        updated = field.input_value()
        assert "Later success — Not delivered" in updated and updated != text
        assert page.evaluate("copies") == [text]
        drawer.locator(".compare-runs").tap()
        compare = page.locator("#night")
        expect(compare).to_contain_text("Private · Selected finishes")
        expect(compare.locator(".caption")).to_contain_text("Failed · Delivery reported")
        compare.locator(".finish-choices button").last.tap()
        expect(compare.locator(".caption")).to_contain_text("Completed · Not delivered")
        expect(compare.locator(".caption")).not_to_contain_text("Release build")
        state["runs"][-1]["delivery"] = "delivered"
        expect(drawer.locator(".run-trace li").last).to_contain_text("Delivery reported", timeout=16000)
        expect(compare.locator(".caption")).to_contain_text("Completed · Not delivered")
        compare.get_by_role("button", name="Back to evidence").tap()
        expect(drawer.locator("#close")).to_be_focused()
        drawer.locator(".compare-runs").tap()
        compare.locator(".finish-choices button").last.tap()
        expect(compare.locator(".caption")).to_contain_text("Completed · Delivery reported")
        page.keyboard.press("Escape")
        expect(drawer.locator(".compare-runs")).to_be_focused()
        assert page.evaluate("copies") == [text]
        page.set_viewport_size(dict(width=1280, height=720))
        page.evaluate("window.deny = false")
        copy.focus()
        page.keyboard.press("Space")
        fresh = field.input_value()
        assert "Later success — Delivery reported" in fresh
        assert page.evaluate("copies") == [text, fresh]
        state["runs"].pop()
        expect(status).to_contain_text("Evidence changed", timeout=16000)
        expect(copy).to_be_focused()
        expect(copy).to_be_in_viewport()
        page.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
        page.keyboard.press("Enter")
        selected()
        state["offline"] = True
        expect(ask).to_have_count(0, timeout=16000)
        expect(drawer.locator("#close")).to_be_focused()
        assert page.evaluate("copies") == [text, fresh]
        assert all(b-a > 5 for a,b in zip(reads[1:], reads[2:])), reads
    assert not errors, errors
    page.close()


Path("screens").mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 args=["--disable-webgl"])
    for demo in (True, False):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])
        proc = subprocess.Popen([shutil.which("node"), "hq/preview.mjs" if demo else "test/fixture-hq.mjs"],
                                env=node_env(PORT=port), stdout=subprocess.PIPE)
        try:
            assert proc.stdout.readline()
            exercise(browser, "http://127.0.0.1:" + port, demo)
        finally:
            proc.terminate()
            proc.wait(timeout=10)
    browser.close()
    print("Ask OpenClaw: mobile demo and private, clipboard, fallback, selection and polling OK")
