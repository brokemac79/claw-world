"""Both handover links, using local fixtures only. Install hq dependencies first."""
from isolated import node_env
from playwright.sync_api import sync_playwright, expect
import json
import os
import shutil
import socket
import subprocess
import sys

node = shutil.which("node")
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"],
    )
    for demo in (True, False):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])
        env = node_env(PORT=port)
        flag = ["--demo"] if demo else []
        cmd = ["scripts/setup.mjs", "--demo"] if demo else ["test/fixture-hq.mjs"]
        proc = subprocess.Popen([node, *cmd], env=env, stdout=subprocess.PIPE)
        try:
            assert proc.stdout.readline()
            brief = subprocess.check_output([node, "scripts/brief.mjs", *flag], env=env, timeout=40)
            result = json.loads(brief)
            assert result["fresh"] and result["priority"] == "failed run", result
            assert result["mode"] == ("simulated" if demo else "private")
            assert result["failedLastRuns24h"] == 1
            assert b"Release build" not in brief and b"GitHub" not in brief
            page = browser.new_page(viewport={"width": 1366, "height": 800}, reduced_motion="reduce")
            page.set_default_timeout(60000)
            errors = []
            page.on("pageerror", lambda error: errors.append(error.message))
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(
                "http://127.0.0.1:" + port + "/") else r.abort())
            page.goto(result["building"])
            page.locator('#panorama[data-ready="yes"]').wait_for()
            expect(page.locator(".rail .reading")).to_have_text("17 rooms")
            page.goto(result["review"])
            target = "Engineering" if demo else "Repairs"
            expect(page.locator(".rail .reading")).to_contain_text(target, timeout=60000)
            expect(page.locator(".rail .reading")).to_contain_text("Error")
            expect(page.locator('#panorama[data-ready="yes"]')).to_be_visible(timeout=60000)
            expect(page.locator("#panorama .landings")).to_have_count(1)
            page.get_by_role("button", name="Activity", exact=True).click()
            expect(page.locator("#panel")).to_contain_text("Release build" if demo else "GitHub nightly build")
            alert = page.locator("#panel .room-signal")
            expect(alert).to_contain_text("Latest run failed")
            expect(alert).to_contain_text("not delivered" if demo else "Delivery was reported")
            expect(alert).to_be_in_viewport()
            assert not page.evaluate("localStorage.getItem('atelier:local:v1')")
            assert not errors, errors
            print("Handover OK", result["mode"], target)
            page.close()
        finally:
            proc.terminate()
            proc.wait(timeout=10)
    browser.close()
