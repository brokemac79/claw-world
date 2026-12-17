"""Rewind the original district. Use the portable file and disposable private HQ only."""
import json
import re
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys

from isolated import node_env
from playwright.sync_api import expect, sync_playwright

shots = Path("screens")
portable = (shots / "Claw-World.html").resolve().as_uri()
flat = "--no-webgl" in sys.argv
prefix = "rewind-flat" if flat else "rewind"


def exercise(browser, origin=None):
    demo = not origin
    errors, requests = [], []
    page = browser.new_page(offline=demo, reduced_motion="reduce", timezone_id="Europe/London",
                            viewport={"width": 1680, "height": 950})
    page.on("pageerror", lambda error: errors.append(error.stack))
    page.on("response", lambda r: errors.append(str(r.status) + " " + r.url) if r.status >= 400 else None)
    page.set_default_timeout(60000)
    root = page.locator("#panorama")
    night = page.locator("#night")
    key = night.locator(".rewind-key")
    player = root.locator(".rewind")
    caption = player.locator(".rewind-caption")
    seek = player.locator("input[type=range]")
    choose = player.get_by_label("Trace a room")
    build = root.locator('.window[data-room="engineering"]')

    def run(job, minute, result):
        return dict(id=job+str(minute), name=job + " report", job=job,
                    end=1797145200000 + minute * 60000, result=result, delivery="not-delivered")

    rows = [run("blue", 3, "ok"), run("red", 6, "error"), run("blue", 6, "ok"),
            run("unlinked", 8, "skipped")]

    def guard(route):
        req = route.request
        if req.method == "GET" and (req.url == portable if demo else req.url.startswith(origin + "/")):
            if req.url.endswith("/ledger/history"):
                requests.append("read")
                return route.fulfill(json=dict(at=1797149520000, complete=False, runs=rows))
            if not req.url.endswith(("/discover", "/design")):
                return route.continue_()
        errors.append(req.method + " " + req.url[:80])
        route.abort()

    page.route("**/*", guard)
    page.add_init_script("""Object.defineProperty(navigator, "clipboard",
        {value:{writeText:()=>{throw Error("Unexpected clipboard")}}})""")
    if not demo:
        def room(key, floor, sources, hidden=False):
            return dict(key=str(key), type="engineering", name="Suite " + str(key), theme="Original",
                        furniture="Original", crew="Claw", floor=floor, hidden=hidden, sources=sources)
        saved = json.dumps(dict(version=1, extras=[], rooms=[
            room(1, 0, ["job:blue"]), room(2, 3, ["job:red"]), room(3, 3, ["job:blue", "job:red"]),
            room(4, 3, ["job:unlinked"], True)]))
        page.add_init_script("if(location.protocol==='http:' && !localStorage.getItem('atelier:local:v1')) "
                             "localStorage.setItem('atelier:local:v1'," + json.dumps(saved) + ")")

    def no_overflow():
        assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth + 1 &&
            document.documentElement.scrollHeight <= innerHeight + 1""")
        assert player.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        if seek.is_visible():
            expect(seek).to_be_in_viewport(ratio=1)
        expect(choose).to_be_in_viewport(ratio=1)
        expect(player.get_by_text("Summary", exact=True)).to_be_in_viewport(ratio=1)

    def shot(name):
        page.mouse.move(2, 2)
        page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
        page.screenshot(path=shots / (prefix + "-" + name + ".png"))
        no_overflow()

    page.goto((portable if demo else origin + "/atelier") + "#night")
    expect(key).to_be_visible()
    if demo:
        expect(night.locator(".tally strong")).to_have_text(["11", "1", "9"])
        page.screenshot(path=shots / (prefix + "-menu.png"))
    key.click()
    expect(night).to_be_hidden()
    expect(seek).to_be_focused(timeout=30000)
    expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
    expect(root.locator(".vista.illustrated")).to_have_count(int(flat))
    if not flat:
        assert root.locator(".vista canvas").evaluate("c => !!c.getContext('webgl2')")
    expect(root.locator(".window.priority")).to_have_count(0)
    expect(root.locator(".film-key")).to_be_hidden()
    if demo:
        expect(caption).to_contain_text("Simulated")
        expect(caption).to_contain_text("22:17:00 UTC")
        expect(build).to_have_attribute("title", "Engineering · No finish yet · Trace room")
        expect(seek).to_have_attribute("max", "10")
        expect(root.locator(".window.cue")).to_have_count(3)
        seek.press("End")
        expect(build).to_have_attribute("title", "Engineering · Failed · Trace room")
        expect(root.locator(".window.cue")).to_have_count(4)
        expect(caption).to_contain_text("07:49:00 UTC")
        expect(caption).to_contain_text("Failed · Not delivered")
        shot("failure")
        for w, h in [(390, 844), (320, 568), (667, 375)]:
            page.set_viewport_size(dict(width=w, height=h))
            shot(str(w))
        page.set_viewport_size(dict(width=1440, height=860))
        build.click()
        expect(choose.locator('option:checked')).to_have_text('Engineering')
        expect(seek).to_be_focused()
        expect(seek).to_have_attribute('max', '2')
        expect(caption).to_contain_text("07:49:00 UTC")
        expect(root.locator(".window.cue")).to_have_count(1)
        seek.press("ArrowLeft")
        expect(caption).to_contain_text("02:06:00 UTC")
        expect(caption).to_contain_text("Completed · Delivery reported")
        shot("trail")
        choose.select_option(label="Library")
        expect(seek).to_be_hidden()
        expect(caption).to_contain_text("Knowledge index")
        expect(caption).to_contain_text("Not requested")
        choose.select_option(label="All rooms")
        expect(seek).to_have_value("6")
        seek.press("Home")
        for _ in range(4):
            seek.press("ArrowRight")
        expect(caption).to_contain_text("02:06:00 UTC")
        expect(build).to_have_attribute("title", "Engineering · Completed · Trace room")
        expect(build).to_have_class(re.compile(r"\blead\b"))
        shot("success")
        player.get_by_role("button", name="Play", exact=True).click()
        expect(seek).to_have_value("5", timeout=12000)
        player.get_by_role("button", name="Pause").click()
        expect(caption).to_contain_text("Home energy forecast")
        page.keyboard.press("Escape")
    else:
        expect(caption).to_contain_text("Partial")
        expect(caption).to_contain_text("Suite 1")
        expect(build).to_have_attribute("title", "Suite 1 · Completed · Trace room")
        seek.press("ArrowRight")
        expect(caption).to_contain_text("2 simultaneous finishes")
        expect(root.locator(".window.cue")).to_have_count(2)
        expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
        expect(build.nth(0)).to_have_attribute("title", "Suite 2 · Failed · Trace room")
        expect(build.nth(1)).to_have_attribute("title", "Suite 3 · Mixed finishes · Trace room")
        shot("mixed")
        choose.select_option(label="Suite 2")
        expect(seek).to_be_hidden()
        expect(caption).to_contain_text("red report")
        expect(caption).not_to_contain_text("blue report")
        choose.select_option(label="Suite 3")
        expect(caption).to_contain_text("2 simultaneous finishes")
        choose.select_option(label="All rooms")
        seek.press("End")
        expect(caption).to_contain_text("No room linked")
        expect(root.locator(".window.cue")).to_have_count(0)
        expect(build).to_have_attribute("title", "Suite 1 · Completed · Trace room")
        assert "Suite 4" not in root.inner_text()
        player.get_by_role("button", name="Summary").click()

    expect(key).to_be_focused()
    expect(root.locator(".window.cue")).to_have_count(0)
    expect(player).to_have_count(0)
    assert page.url.endswith("#night")
    page.keyboard.press("Escape")
    expect(night).to_be_hidden()
    expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
    if demo:
        expect(build).to_have_attribute("title", "Engineering · Error")
        expect(root.locator(".window.priority")).to_have_count(1)
        # Start the same story from inside the movie and return to its exact timestamp.
        root.locator(".film-key").click()
        film = page.locator(".cinema")
        video = film.locator("video")
        video.evaluate("v=>{v.muted=true;v.pause()}")
        film.locator(".ki-chapters").select_option("19.2")
        film.locator(".ki-scene").click()
        key.click()
        expect(film).to_be_hidden()
        expect(seek).to_be_focused()
        seek.press("End")
        player.get_by_role("button", name="Summary").click()
        expect(key).to_be_focused()
        night.get_by_text("Back to film", exact=True).click()
        expect(film.locator(".ki-scene")).to_be_focused()
        expect(video).to_have_js_property("paused", True)
        assert abs(video.evaluate("v=>v.currentTime") - 19.2) < .02
        assert page.evaluate("localStorage.length + sessionStorage.length") == 0
        assert not requests
    else:
        assert requests == ["read"]
        assert page.evaluate("localStorage.getItem('atelier:local:v1')") == saved
    # A deliberate room visit ends the historical view and restores current
    # activity, even if this visit began at the Front desk.
    if demo:
        page.keyboard.press("Escape")
    root.locator("#editor").click()
    expect(root).to_be_hidden()
    page.locator("#replay").click()
    key.click()
    expect(player).to_be_visible()
    page.keyboard.press("Escape")
    expect(key).to_be_focused()
    expect(root).to_be_hidden()
    key.click()
    expect(player).to_be_visible()
    choose.select_option(label="Engineering" if demo else "Suite 1")
    if demo:
        seek.press("ArrowRight")
        expect(caption).to_contain_text("02:06:00 UTC")
    player.locator(".rewind-enter").click()
    expect(player).to_have_count(0)
    expect(night).to_be_hidden()
    expect(root.locator('.rail .reading')).to_contain_text("Engineering · Error" if demo else "Suite 1 ·")
    expect(root.get_by_role("button", name="Activity", exact=True)).to_be_focused(timeout=30000)
    page.keyboard.press("Enter")
    selection = page.locator("#panel .rewind-evidence")
    expect(selection).to_be_visible()
    expect(selection).to_contain_text("02:06" if demo else "blue report")
    expect(selection).to_contain_text("Later run failed" if demo else "No unique schedule match")
    if demo:
        expect(selection).to_contain_text("07:49 UTC · Later run failed · Not delivered")
    expect(page.locator("#panel")).to_contain_text("All room activity")
    page.screenshot(path=shots / (prefix + ("-selection" if demo else "-missing") + ".png"))
    page.keyboard.press("Escape")
    root.get_by_role("button", name="Building", exact=True).click()
    expect(root.locator(".vista")).to_have_attribute("data-view", "building")
    assert requests == ([] if demo else ["read", "read"])
    # The agent shares a fixed link. Resolve the latest recorded failure
    # afresh, grouping simultaneous finishes. No timestamps travel in the URL.
    url = portable if demo else origin + "/atelier"
    page.goto("about:blank")
    page.goto(url + "#rewind")
    expect(player).to_be_visible(timeout=60000)
    expect(seek).to_be_focused()
    expect(seek).to_have_value("10" if demo else "1")
    expect(caption).to_contain_text("07:49:00" if demo else "2 simultaneous finishes")
    expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
    expect(player.get_by_role("button", name="Again" if demo else "Play")).to_be_visible()
    page.keyboard.press("Escape")
    expect(key).to_be_focused()
    page.keyboard.press("Escape")
    expect(page).to_have_url(url)
    if not demo:
        rows[:] = [run("blue", 4, "ok")]
        page.goto(url + "#rewind")
        expect(caption).to_contain_text("blue report")
        expect(caption).to_contain_text("Partial")
        expect(seek).to_be_hidden()
        page.keyboard.press("Escape")
        expect(key).to_be_focused()
        page.keyboard.press("Escape")
        expect(page).to_have_url(url)
        rows.clear()
        page.goto(url + "#rewind")
        expect(night).to_contain_text("No finishes in the available records.")
        expect(key).to_have_count(0)
        expect(player).to_have_count(0)
        assert requests == ["read"] * 5
        # The second Studio finishes first. Its number must still agree
        # with Find, even on a night when the first room has no finish.
        same = [room(1, 0, ["job:red"]), room(2, 0, ["job:blue"])]
        for place in same:
            place["name"] = "Studio"
        plan = json.dumps(dict(version=1, extras=[], rooms=same))
        page.evaluate("plan=>localStorage.setItem('atelier:local:v1', plan)", plan)
        for first in (True, False):
            rows[:] = [run("blue", 3, "ok")]
            if first:
                rows.append(run("red", 5, "error"))
            page.goto("about:blank")
            page.goto(url + "#rewind")
            expect(player).to_be_visible(timeout=60000)
            choose.select_option(label="Studio · 2 of 2 · Headquarters · Room 2")
            expect(caption).to_contain_text("blue report")
        assert requests == ["read"] * 7
    assert not errors, errors
    print("Rewind OK", prefix, "offline London and film" if demo else "partial private fixture and wings")
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 args=["--disable-webgl" if flat else "--enable-unsafe-swiftshader"])
    exercise(browser)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = str(sock.getsockname()[1])
    proc = subprocess.Popen([shutil.which("node"), "test/fixture-hq.mjs"],
                            env=node_env(PORT=port), stdout=subprocess.PIPE)
    try:
        assert proc.stdout.readline()
        exercise(browser, "http://127.0.0.1:" + port)
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        browser.close()
