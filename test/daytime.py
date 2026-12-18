"""Rewind today's work from one existing reading. No archive, jobs or private host."""
from pathlib import Path
import json
import os
import shutil
import socket
import subprocess
import sys

from isolated import node_env
from playwright.sync_api import expect, sync_playwright

screens = Path("screens")
portable = (screens / "Claw-World.html").resolve().as_uri()
flat = "--no-webgl" in sys.argv
prefix = "recent-flat" if flat else "recent"
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
base = "http://127.0.0.1:" + port
node = shutil.which("node")


def scenario(browser, demo):
    url = portable if demo else base + "/atelier"
    page = browser.new_page(offline=demo, reduced_motion="reduce", timezone_id="Europe/London",
                            viewport={"width": 1560, "height": 865})
    errors = []
    page.set_default_timeout(25000)
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.on("response", lambda res: errors.append(res.url) if res.status >= 400 else None)
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard',
        {value:{writeText:()=>{throw Error('Unexpected copy')}}})""")
    now = 1797163200000
    jobs = [{"id": k, "name": "Report"} for k in ["one", "two"]]
    rows = [dict(id=k+str(m), job=k, result=r, name="Report", end=now-m*60000,
                 delivery="delivered" if k == "two" else "not-delivered") for k, m, r in [
        ("two", 3, "ok"), ("one", 7, "error"), ("two", 7, "ok"), ("one", 65, "ok"),
    ]]
    state = dict(time=now, serverTime=now, ok=True, jobs=jobs, runs=rows, runsPartial=True)

    def guard(route):
        req = route.request
        path = req.url.split("#")[0]
        if req.method == "GET":
            if demo and path == portable:
                return route.continue_()
            if not demo and path == base + "/state":
                return route.fulfill(json=state)
            if (not demo and path.startswith(base + "/") and "?" not in path and
                    path[len(base):].split("/")[1] not in ("ledger", "discover", "design")):
                return route.continue_()
        errors.append(req.method + " " + path[:80])
        route.abort()

    page.route("**/*", guard)
    root = page.locator("#panorama")
    player = root.locator(".rewind")
    caption = player.locator(".rewind-caption")
    seek = player.locator("input[type=range]")
    choose = player.get_by_label("Trace a room or schedule")
    panel = page.locator("#night")
    drawer = page.locator("#panel")

    def jump():
        page.goto("about:blank")
        page.goto(url + "#recent")

    if demo:
        page.goto(url + "#example")
        expect(player).to_be_visible(timeout=60000)
        expect(caption).to_contain_text("Release build")
        expect(caption).to_contain_text("23:50")
        expect(seek).to_have_value("0")
        seek.press("End")
        expect(caption).to_contain_text("07:49")
        expect(caption).to_contain_text("Failed · Not delivered")
    jump()
    expect(player).to_be_visible(timeout=60000)
    expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
    expect(root.locator(".vista.illustrated")).to_have_count(int(flat))
    expect(caption).to_contain_text("Recent")
    expect(caption).to_contain_text("08:11" if demo else "11:57")
    expect(seek).to_have_value("17" if demo else "2")
    expect(choose.locator("optgroup[label=Schedules] option")).to_have_count(9 if demo else 2)
    if not demo:
        expect(caption).to_contain_text("Partial")
        assert "Release build" not in player.inner_text()
        choose.select_option(label="Report · 2 of 2")
        expect(caption).to_contain_text("Delivery reported")
        seek.press("Home")
        expect(caption).to_contain_text("11:53")
        expect(caption).to_contain_text("Completed")
    choose.select_option(label="Release build" if demo else "Report · 1 of 2")
    expect(caption).to_contain_text("Failed · Not delivered")
    expect(caption).to_contain_text("07:49" if demo else "11:53")
    expect(seek).to_have_value("2" if demo else "1")
    assert page.url == url + "#recent"
    for width, height in [(1560,865), (320,568), (667,375), (390,844)]:
        page.set_viewport_size(dict(width=width, height=height))
        expect(choose).to_be_in_viewport(ratio=1)
        expect(player.get_by_text("Summary", exact=True)).to_be_in_viewport(ratio=1)
        assert player.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        page.screenshot(path=screens / f"{prefix}-{'demo' if demo else 'owner'}-{width}.png")
    seek.press("ArrowLeft")
    expect(caption).to_contain_text("02:06" if demo else "10:55")
    expect(caption).to_contain_text("Completed")
    seek.press("ArrowRight")
    player.locator(".rewind-enter").click()
    action = root.get_by_role("button", name="Activity", exact=True)
    expect(action).to_be_focused(timeout=45000)
    action.click()
    evidence = drawer.locator(".rewind-evidence")
    expect(evidence).to_contain_text("Release build" if demo else "Report · 1 of 2")
    expect(evidence).to_contain_text("Recovery unknown")
    expect(evidence).not_to_contain_text("11:57")
    page.keyboard.press("Escape")
    page.set_viewport_size(dict(width=1280, height=720))
    page.keyboard.press("/")
    find = page.locator(".finder")
    find.get_by_role("combobox").fill("recent runs")
    page.keyboard.press("Enter")
    expect(player).to_be_visible()
    page.keyboard.press("Escape")
    expect(panel.locator("h2")).to_have_text("Recent runs")
    expect(panel).to_contain_text("up to 100 runs")
    expect(panel.locator(".tally strong")).to_have_text(["18", "1", "15"] if demo else ["4", "1", "2"])
    expect(panel.locator(".rewind-key")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page).to_have_url(url)
    page.keyboard.press("/")
    find.get_by_role("combobox").fill("Release build" if demo else "Report")
    page.keyboard.press("Enter")
    drawer.get_by_text("Rewind this schedule →").click()
    expect(choose).to_be_visible()
    expect(choose.locator("option:checked")).to_have_text("Release build" if demo else "Report · 1 of 2")
    expect(caption).to_contain_text("Failed · Not delivered")
    assert page.evaluate("localStorage.length+sessionStorage.length") == 0
    if not demo:
        state["runs"] = []
        jump()
        expect(panel).to_contain_text("No finishes in the available records")
        expect(player).to_have_count(0)
        state.update(runs=rows, offline=True)
        jump()
        expect(panel).to_contain_text("No fresh reading")
        expect(player).to_have_count(0)
        expect(panel).not_to_contain_text("Report")
    assert not errors, errors
    print("Recent runs, exact schedule, shared room, no archive, no saves OK", prefix,
          "portable" if demo else "private fixture")
    page.close()


proc = subprocess.Popen([node, "test/fixture-hq.mjs"], env=node_env(PORT=port), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    brief = json.loads(subprocess.check_output([node, "scripts/brief.mjs"], env=node_env(PORT=port)))
    assert brief["recent"] == base + "/atelier#recent"
    assert "GitHub nightly" not in str(brief)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                               args=["--disable-webgl" if flat else "--enable-unsafe-swiftshader"])
        scenario(b, True)
        scenario(b, False)
        b.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
