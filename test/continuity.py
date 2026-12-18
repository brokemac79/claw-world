"""A visitor with no network can follow one case all the way from the brief to an agent."""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys

from isolated import node_env
from playwright.sync_api import sync_playwright, expect

out = Path("screens")
portable = (out / "Claw-World.html").resolve().as_uri()
compact = (out / "Claw-HQ.html").resolve().as_uri()
node = shutil.which("node")


def walk(browser, zone, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, offline=True,
                            reduced_motion="reduce", timezone_id=zone)
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.route("**/*", lambda r: r.continue_() if r.request.url in (portable, compact)
               else (errors.append(r.request.url[:48]), r.abort()))
    page.add_init_script("""window.copies = []
        Object.defineProperty(navigator, "clipboard", {value:{writeText:async x => copies.push(x)}})""")
    page.goto(portable + "#rounds")
    story = page.locator(".rounds-story")
    expect(story).to_contain_text("Snapshot 08:12 UTC")
    for _ in range(3):
        page.get_by_role("button", name="Next →").click()
    expect(story).to_contain_text("07:49 UTC")
    expect(story).to_contain_text("Release build failed")
    page.get_by_role("button", name="Stay here").click()
    page.get_by_role("button", name="Activity", exact=True).click()
    signal = page.locator(".room-signal")
    expect(signal).to_contain_text("07:49 UTC")
    expect(signal).to_contain_text("08:12 UTC")
    expect(signal).to_contain_text("not delivered")
    evidence = page.locator(".run-trace")
    expect(evidence.locator("li b")).to_have_text(["Prior success", "Failed"])
    expect(evidence.locator("time")).to_contain_text(["02:06 UTC", "07:49 UTC"])
    prompt = page.locator(".ask-local textarea").input_value()
    assert "Prior success — Delivery reported\nFailed — Not delivered" in prompt
    assert not any(word in prompt for word in ("Release build", "sample6", "02:06", "07:49"))
    try_it = signal.locator(".rehearse")
    expect(try_it).to_be_in_viewport(ratio=1)
    expect(page.locator(".ask-copy")).to_be_in_viewport(ratio=1)
    page.screenshot(path=out / f"episode-{width}.png")
    compare = page.get_by_role("button", name="Compare finishes", exact=False)
    compare.click()
    dialog = page.locator("#night")
    picks = dialog.locator(".finish-choices button")
    expect(picks).to_have_count(2)
    expect(picks.locator("small")).to_have_text(["Delivery reported", "Not delivered"])
    expect(picks.first).to_be_focused()
    expect(picks.first).to_have_attribute("aria-pressed", "true")
    expect(dialog.locator(".caption")).to_contain_text("Completed · Delivery reported")
    expect(dialog.locator(".caption")).to_contain_text("02:06:00 UTC")
    expect(dialog.locator(".tools")).to_be_hidden()
    expect(dialog.locator(".location button")).to_be_hidden()
    picks.last.click()
    expect(dialog.locator(".caption")).to_contain_text("Failed · Not delivered")
    expect(dialog.locator(".caption")).to_contain_text("07:49:00")
    expect(dialog.locator(".projector canvas.lit")).to_have_count(1, timeout=45000)
    assert dialog.evaluate("d => d.scrollWidth <= d.clientWidth")
    page.screenshot(path=out / f"comparison-{width}.png")
    picks.first.click()
    expect(dialog.locator(".screening")).to_have_attribute("data-state", "completed")
    expect(dialog.locator(".caption")).not_to_contain_text("Failed")
    page.keyboard.press("Escape")
    expect(compare).to_be_focused()
    expect(signal).to_contain_text("07:49 UTC")
    world = page.locator(".voyage")
    why = signal.locator(".replay-file")
    expect(signal).to_contain_text("One failed run appears in 4 rooms")
    why.click()
    expect(world.locator(".vw-up")).to_have_text("‹ Activity")
    expect(world.locator(".tk-missing")).to_be_visible()
    expect(world.locator(".tk-over")).to_contain_text("1 of 3")
    world.locator(".tk-next").click()
    expect(world.locator(".tk-over")).to_contain_text("2 of 3")
    world.locator(".vw-up").click()
    expect(why).to_be_focused()
    try_it.click()
    expect(world.locator(".vw-badge")).to_have_text("Fictional exercise")
    expect(world.locator(".vw-up")).to_have_text("‹ Activity")
    expect(world.locator(".tk-copy")).to_be_focused()
    expect(world.locator(".tk-copy")).to_be_in_viewport(ratio=1)
    request = world.locator(".tk-request").inner_text()
    assert 'RESCUE.md' in request and 'No real jobs' in request
    assert page.evaluate('copies') == []
    page.wait_for_timeout(200)
    page.screenshot(path=out / f"your-turn-{width}.png")
    world.locator(".tk-copy").click()
    assert page.evaluate('copies') == [request]
    page.keyboard.press("Escape")
    expect(world).to_be_hidden()
    expect(try_it).to_be_focused()
    try_it.click()
    world.get_by_text("Watch the recorded repair →").click()
    expect(world.locator(".vw-badge")).to_have_text("Simulated replay")
    expect(world.locator(".tk-proof b")).to_have_text(["Failed", "No receipt"])
    world.get_by_role("button", name="08:14").click()
    expect(world.locator(".tk-proof b")).to_have_text(["Passed", "Received"])
    expect(world.locator(".tk-note")).to_contain_text("HQ stays at 08:12")
    world.locator(".vw-up").click()
    expect(try_it).to_be_focused()
    expect(signal).to_contain_text("07:49 UTC")
    page.keyboard.press("Escape")
    page.goto(portable + "#night")
    panel = page.locator("#night")
    expect(panel.locator(".tally strong")).to_have_text(["11", "1", "9"])
    expect(panel.locator(".jump")).to_contain_text("07:49")
    page.keyboard.press("Escape")
    expect(page).to_have_url(portable)
    page.goto(portable + "#rescue")
    expect(world.locator(".tk-agent")).to_be_visible()
    expect(world.locator(".tk-copy")).to_be_in_viewport(ratio=1)
    page.keyboard.press("Escape")
    expect(page).to_have_url(portable)
    assert page.evaluate("localStorage.length") == 0
    if width == 320:
        page.goto(compact + "#attention")
        page.get_by_role("button", name="Activity", exact=True).click()
        expect(signal).to_contain_text("07:49 UTC")
        expect(try_it).to_have_count(0)
    assert not errors, errors
    page.close()
    print(zone, width, "OK 08:12 showroom, 07:49 release, manual repair request and independent replay")


def handoff(browser, demo):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = str(sock.getsockname()[1])
    origin = "http://127.0.0.1:" + port
    env = node_env(PORT=port)
    proc = subprocess.Popen([node, "hq/preview.mjs" if demo else "test/fixture-hq.mjs"],
                            stdout=subprocess.PIPE, env=env)
    try:
        assert proc.stdout.readline()
        args = ["--demo"] if demo else []
        report = json.loads(subprocess.check_output([node, "scripts/brief.mjs", *args], env=env, timeout=40))
        page = browser.new_page(viewport=dict(width=1200, height=740),
                                reduced_motion="reduce", timezone_id="America/New_York")
        errors, history = [], []
        page.on("pageerror", lambda e: errors.append(e.stack))

        def guard(route):
            req = route.request
            if req.method != "GET" or not req.url.startswith(origin + "/") or "?" in req.url:
                errors.append(req.url)
                route.abort()
            elif req.url.endswith("/ledger/history"):
                history.append(req.url)
                if len(history) == 1:
                    route.fulfill(json=dict(at=1797149520000, complete=False, runs=[
                        dict(id="one", job="test", name="Private fixture", result="error",
                             delivery="delivered", end=1797148140000)
                    ]))
                else:
                    route.fulfill(status=503, json=dict(at=1797149520000, complete=True, runs=[]))
            else:
                route.continue_()

        page.route("**/*", guard)
        if demo:
            assert report["simulatedAt"] == "2026-12-13T08:12:00.000Z"
            page.goto(report["rescue"])
            expect(page.locator(".tk-agent")).to_be_visible()
            page.keyboard.press("Escape")
        else:
            assert "rescue" not in report and "simulatedAt" not in report
            page.goto(report["review"])
            page.get_by_role("button", name="Activity", exact=True).click()
            expect(page.locator(".room-signal")).not_to_contain_text(" UTC")
            expect(page.locator(".rehearse")).to_have_count(0)
            page.keyboard.press("Escape")
        page.goto(origin + "/atelier#night")
        night = page.locator("#night")
        expect(night.locator(".jump")).to_contain_text("07:49" if demo else "02:49")
        if not demo:
            expect(night).to_contain_text("Partial history")
            expect(night).to_contain_text("America/New_York")
        page.keyboard.press("Escape")
        expect(page).to_have_url(origin + "/atelier")
        expect(page.locator("#panorama")).to_be_visible()
        if not demo:
            page.goto(origin + "/atelier#night")
            expect(night).to_contain_text("History unavailable")
            expect(night.locator(".tally")).to_have_count(0)
        assert len(history) == (0 if demo else 2), history
        assert not errors, errors
        print(report["mode"], "OK links, clock separation and incomplete history")
        page.close()
    finally:
        proc.terminate()
        proc.wait(timeout=10)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 args=["--enable-unsafe-swiftshader" if "--webgl" in sys.argv else "--disable-webgl"])
    for args in [("America/Los_Angeles", 320, 568), ("Asia/Tokyo", 390, 844),
                 ("Pacific/Auckland", 667, 375), ("Asia/Kolkata", 1440, 850)]:
        walk(browser, *args)
    for demo in (True, False):
        handoff(browser, demo)
    browser.close()
