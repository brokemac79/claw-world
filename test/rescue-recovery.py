"""Offline rescue reads. Chromium uses the real timeout and poll, but no server."""
from pathlib import Path
import os
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = "http://127.0.0.1:18819"
project = "0123456789abcdef"
sha = "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228"
failed = dict(build="failed", tokyo="not-delivered")
missing = dict(build="passed", tokyo="not-delivered")
received = dict(build="passed", tokyo="received")
original = dict(project=project, revision=0, pending=False, closed=False,
                results=[failed], receiptSHA256=None)
verified = dict(original, revision=2, closed=True, results=[failed, received], receiptSHA256=sha)
html = Path("hq/rescue/index.html").read_text(encoding="utf-8").replace(
    'data-rescue=""', f'data-demo data-rescue="{project}"')
assets = {"/" + f: Path("hq/node_modules/three/build", f)
          for f in ("three.module.min.js", "three.core.min.js")}
for font in ("dm-sans", "space-grotesk"):
    assets["/" + font.split("-")[0] + ".woff2"] = Path(
        "hq/node_modules/@fontsource-variable", font, "files", font + "-latin-wght-normal.woff2")
for folder in ("hq/atelier", "hq/loft", "hq/rescue", "hq/voyage", "hq/relay", "world/client"):
    for path in Path(folder).rglob("*"):
        if path.suffix in (".js", ".svg", ".webp", ".css"):
            assets["/" + path.as_posix().removeprefix("hq/")] = path


def exercise(page):
    errors, stalled = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    reading = original

    def respond(route):
        request = route.request
        path = urlsplit(request.url).path
        if request.method == "GET" and request.url == origin + path:
            if path == "/atelier":
                return route.fulfill(content_type="text/html", body=html)
            if path == "/rescue":
                if reading == "stall":
                    stalled.append(route)
                    return  # Leave pending until the page's AbortSignal fires.
                if reading == "lost":
                    return route.abort()
                return route.fulfill(json=reading)
            if path in assets:
                return route.fulfill(path=assets[path])
        errors.append("unexpected request")
        route.abort()

    page.route("**/*", respond)
    page.goto(origin + "/atelier#engineering")
    verdict, flight = page.locator("#verdict"), page.locator("#flight")
    digest, log = page.locator("#digest"), page.locator("#log")

    def unknown():
        expect(verdict).to_have_text("Evidence unavailable", timeout=12000)
        for key in ("build", "delivery"):
            expect(page.locator("#" + key)).to_have_text("Unknown")
        expect(page.locator(".receipt .ok")).to_have_count(0)
        expect(digest).to_be_empty()
        expect(flight).to_be_hidden()
        expect(page.locator(".voyage")).to_be_hidden()
        expect(page.locator(".reading")).to_have_text("Engineering · Unavailable")
        expect(page.locator(".dispatch")).to_contain_text("automatically")

    def proven():
        expect(verdict).to_have_text("Verified locally", timeout=12000)
        expect(digest).to_contain_text(sha[:12])
        expect(flight).to_be_visible()
        expect(page.locator(".reading")).to_have_text("Engineering · Completed")

    expect(page.locator(".reading")).to_have_text("Engineering · Error", timeout=60000)
    expect(page.locator(".vista.illustrated")).to_have_count(int("--webgl" not in sys.argv))
    page.locator("#history").click()
    reading = "lost"
    unknown()
    expect(log).not_to_contain_text("07:49")
    expect(log).to_contain_text("automatically")
    reading = dict(original, revision=1, pending=True)
    expect(verdict).to_have_text("Edit awaiting check", timeout=10000)
    expect(log).to_contain_text("07:49")
    reading = original
    unknown()
    reading = verified
    proven()
    expect(log).to_contain_text("Release check 1 · run / delivered")
    page.locator("#dismiss").click()
    print("Lost read, pending edit, rollback and one-edit recovery OK")

    flight.click()
    expect(page.locator(".flight-sha")).to_have_text(sha, timeout=15000)
    page.locator(".voyage .ki-open").click()
    expect(page.locator(".ki-dialog")).to_be_visible()
    reading = "stall"
    unknown()
    expect(page.locator(".ki-dialog")).to_be_hidden()
    expect(log).to_be_empty()
    assert len(stalled) == 1
    stalled.pop().abort()
    expect(page.locator(".flight-sha")).to_have_count(0)
    reading = verified
    proven()
    expect(page.locator(".voyage")).to_be_hidden()
    print("Receipt timeout, automatic return and map dismissal OK")

    for invalid in (dict(verified, receiptSHA256=[sha]),
                    dict(verified, receiptSHA256="0" * 64),
                    dict(original, revision=2, results=[failed, missing]),
                    dict(verified, revision=4, results=[failed, missing, received]),
                    original):
        reading = invalid
        unknown()
        reading = verified
        proven()
    flight.click()
    expect(page.locator(".flight-sha")).to_have_text(sha)
    expect(page.locator(".flight-steps button")).to_have_count(2)
    assert project not in page.locator("body").inner_text()
    assert page.evaluate("localStorage.length === 0 && sessionStorage.length === 0")
    assert not errors, errors
    print("Malformed, conflicting and superseded reads rejected; same receipt restored OK")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 args=["--enable-unsafe-swiftshader" if "--webgl" in sys.argv else "--disable-webgl"])
    try:
        exercise(browser.new_page(offline=True, reduced_motion="reduce", viewport=dict(width=390, height=844)))
    finally:
        browser.close()
