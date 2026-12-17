"""Run from repo root after installing locked HQ dependencies. No real CLI or data."""

import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from playwright.sync_api import expect, sync_playwright
from isolated import node_env

node = shutil.which("node")
out = Path("screens")
out.mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = "http://127.0.0.1:" + port


def run(script, *args, code=0):
    done = subprocess.run(
        [node, "scripts/" + script + ".mjs", *args],
        env=env,
        capture_output=True,
        timeout=15,
    )
    assert done.returncode == code, (script, done.returncode, done.stderr)
    if done.stdout:
        return json.loads(done.stdout)


@contextmanager
def serve():
    proc = subprocess.Popen(
        [node, "scripts/rescue.mjs", "serve", key], env=env, stdout=subprocess.PIPE
    )
    try:
        assert b"Fictional" in proc.stdout.readline()
        assert b"HQ ready" in proc.stdout.readline()
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        with socket.socket() as s:
            assert s.connect_ex(("127.0.0.1", int(port))) != 0


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    env = node_env(
        PORT=port,
        HOME=folder,
        TMP=folder,
        TEMP=folder,
        TMPDIR=folder,
        SHOWROOM_HOST="example.invalid",
        HQ_OPENCLAW_ENTRY="NEVER",
    )
    key = run("rescue", "new")["case"]
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"],
    )
    p = browser.new_page(viewport=dict(width=1280, height=720), reduced_motion="reduce")
    p.set_default_timeout(50000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.stack))

    def guard(route):
        req = route.request
        if (
            req.method == "GET"
            and req.url.startswith(origin + "/")
            and key not in req.url
            and "?" not in req.url
            and not req.url.endswith(("/state", "/discover", "/design"))
        ):
            route.continue_()
        else:
            errors.append(req.url)
            route.abort()

    p.route("**/*", guard)

    def capture(name):
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.screenshot(path=out / ("rescue-" + name + ".png"), full_page=True)

    def brief():
        result = run("rescue", "brief", key)
        assert key not in json.dumps(result)
        return result

    with serve():
        info = brief()
        assert info["mode"] == "simulated rehearsal" and info["fresh"]
        assert info["building"] == origin + "/atelier#shift"
        assert info["review"] == origin + "/atelier#engineering"
        assert info["failedLastRuns24h"] == 1 and info["priority"] == "failed run"
        p.goto(info["review"])
        expect(p.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=100000)
        expect(p.locator(".vista.illustrated")).to_have_count(int("--no-webgl" in sys.argv))
        expect(p.locator(".reading")).to_have_text("Engineering · Error")
        expect(p.locator("#flight")).to_be_hidden()
        expect(p.get_by_role("button", name="Edit room")).to_have_count(0)
        expect(p.get_by_role("button", name="Postcard")).to_have_count(0)
        capture("initial")
        p.get_by_role("button", name="Activity", exact=True).click()
        expect(p.locator("#log")).to_contain_text("07:49 · Release build")
        manifest = run("rescue", "inspect", key)
        assert "rollback" not in manifest["manifest"]["sections"]
        run("rescue", "edit", key, "0", "changes,title", "TYO")
        assert brief()["priority"] == "check pending"
        expect(p.locator(".reading")).to_have_text(
            "Engineering · Awaiting check", timeout=15000
        )
        bad = run("rescue", "check", key, "1", code=2)
        assert bad["proof"]["build"] == "failed"
        expect(p.locator("#verdict")).to_have_text("Check failed", timeout=15000)
        run("rescue", "edit", key, "2", "title,changes,rollback", "LON")
        partial = run("rescue", "check", key, "3", code=2)
        assert (
            partial["proof"]["build"] == "passed"
            and partial["proof"]["inboxSHA256"] is None
        )
        expect(p.locator("#log")).to_contain_text(
            "Release check 2 · run / not-delivered", timeout=15000
        )
        expect(p.locator("#log")).to_contain_text("Build passed · Delivery missing")
        assert brief()["priority"] == "delivery missing"
        p.keyboard.press("Escape")
        expect(p.locator(".reading")).to_have_text("Engineering · Delivery missing")
        expect(p.locator("#verdict")).to_have_text("Delivery missing")
        expect(p.locator("#flight")).to_be_hidden()
        expect(p.locator("#digest")).to_be_empty()
        capture("partial")
        run("rescue", "edit", key, "4", "title,changes,rollback", "TYO")
        good = run("rescue", "check", key, "5")["proof"]
        assert good["inboxSHA256"] == good["expectedSHA256"] == good["bundleSHA256"]
        expect(p.locator("#delivery")).to_have_text("Received", timeout=15000)
        expect(p.locator(".reading")).to_have_text("Engineering · Completed")
        expect(p.locator("#guide")).to_contain_text("rollback")
        expect(p.locator("#digest")).to_contain_text(good["inboxSHA256"][:12])
        capture("verified")
        p.locator("#flight").click()
        route_map = p.locator(".voyage")
        expect(route_map).to_be_visible()
        steps = route_map.locator(".flight-steps button")
        expect(steps).to_have_count(4)
        expect(steps.locator("strong")).to_have_text([
            "Build failed", "Build failed", "Passed · No receipt", "Received locally"
        ])
        expect(route_map.locator(".flight-sha")).to_have_text(good["inboxSHA256"])
        expect(route_map.locator(".vw-caption")).to_contain_text("08:15 London")
        expect(route_map.locator(".tk-paper")).to_have_count(0)
        invite = route_map.locator(".ki-open")
        expect(invite).to_be_visible()
        assert key not in route_map.inner_text()
        capture("map")
        steps.first.click()
        expect(invite).to_be_hidden()
        expect(route_map.locator(".vw-caption")).to_contain_text("07:49 London")
        expect(route_map.locator(".flight-sha")).to_be_empty()
        expect(route_map.locator(".flight-label")).to_have_text("No dispatch")
        steps.nth(2).click()
        expect(invite).to_be_hidden()
        expect(route_map.locator(".vw-caption")).to_contain_text("08:14 London")
        expect(route_map.locator(".flight-sha")).to_be_empty()
        expect(route_map.locator(".flight-label")).to_have_text("Delivery missing")
        steps.last.click()
        expect(route_map.locator(".flight-sha")).to_have_text(good["inboxSHA256"])
        invite.click()
        preview = p.locator(".ki-dialog")
        expect(preview).to_be_visible()
        assert all(part not in preview.inner_text() for part in (key, origin, good["inboxSHA256"]))
        expect(preview.locator(".ki-request")).to_contain_text("private brief")
        p.keyboard.press("Escape")
        expect(invite).to_be_focused()
        expect(steps.last).to_have_attribute("aria-pressed", "true")
        route_map.get_by_text("Return to HQ", exact=True).click()
        expect(route_map).to_be_hidden()
        result = brief()
        assert result["priority"] is None and result["failedLastRuns24h"] == 0
        assert (
            result["rehearsal"]["closed"]
            and not result["rehearsal"]["externalDelivery"]
        )
        p.set_viewport_size(dict(width=390, height=844))
        capture("phone")
        p.locator("#history").click()
        expect(p.locator("#log")).to_contain_text(
            "07:49 · Release build · run / not-delivered"
        )
        expect(p.locator("#log")).to_contain_text("Release check 3 · run / delivered")
        p.keyboard.press("Escape")
        p.locator("#replay").click()
        expect(p.locator("#night .tally strong")).to_have_text(["11", "1", "9"])
        expect(p.locator("#night .jump")).to_contain_text("07:49")
        p.keyboard.press("Escape")
        assert p.evaluate("localStorage.length===0 && sessionStorage.length===0")
        p.locator("#flight").click()
        expect(route_map).to_be_visible()
        capture("map-phone")
        invite.click()
        expect(preview).to_be_visible()
    expect(p.locator("#verdict")).to_have_text("Evidence unavailable", timeout=15000)
    expect(preview).to_be_hidden()
    expect(p.locator("#digest")).to_be_empty()
    expect(route_map).to_be_hidden()
    expect(p.locator("#flight")).to_be_hidden()
    with serve():
        assert brief() == result
        expect(p.locator("#delivery")).to_have_text("Received", timeout=15000)
        expect(p.locator("#digest")).to_contain_text(good["inboxSHA256"][:12])
        run("rescue", "check", key, "5", code=1)
        run("rescue", "edit", key, "6", "title", "LON", code=1)
        assert brief() == result
    run("rescue", "remove", key, "6")
    assert not errors, errors
    browser.close()
    print(
        "Rehearsal: original failure, wrong, build-only, receipt, history, restart, closed and read-only OK"
    )
