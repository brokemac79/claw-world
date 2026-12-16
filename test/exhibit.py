"""Independent owner and visitor, loopback showroom only."""

import os, shutil, subprocess, socket, json
from pathlib import Path
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

Path("screens").mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = "http://127.0.0.1:" + str(port)
proc = subprocess.Popen(
    [shutil.which("node"), "hq/preview.mjs", "--open-house"],
    env=node_env(PORT=str(port)),
    stdout=subprocess.PIPE,
)
try:
    assert proc.stdout.readline()
    owner = proc.stdout.readline().decode().strip()
    assert owner.startswith(base + "/open-house#owner=")
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        errors = []

        def browser(w):
            a = b.new_page(viewport=dict(width=w, height=900), reduced_motion="reduce")
            a.on("pageerror", lambda e: errors.append(e.stack))
            a.on(
                "response", lambda r: errors.append(r.url) if r.status >= 400 else None
            )

            def guard(r):
                if r.request.url.startswith(base + "/") and (
                    r.request.method == "GET" or r.request.url == base + "/exhibit"
                ):
                    r.continue_()
                else:
                    errors.append(r.request.url)
                    r.abort()

            a.route("**/*", guard)
            return a

        a = browser(960)
        v = browser(1200)
        a.goto(owner)
        assert "#" not in a.url
        a.get_by_label("Design").select_option("operations")
        expect(a.locator("canvas.lit")).to_have_count(1, timeout=30000)
        assert v.request.get(base + "/exhibit").json() is None
        a.get_by_text("Show in sample lobby").click()
        expect(a.locator("#message")).to_contain_text("On display")
        v.goto(base + "/open-house")
        expect(v.locator("canvas.lit")).to_have_count(1, timeout=30000)
        v.screenshot(path="screens/visitor-v9.png")
        assert (
            v.request.delete(base + "/exhibit", headers={"Origin": base}).status == 403
        )
        assert v.request.get(base + "/state").status == 404
        v.get_by_text("Review disconnected copy").click()
        raw = json.loads(v.locator("textarea").input_value())
        assert (
            set(raw) == {"version", "kind", "design", "theme", "furniture", "crew"}
            and raw["design"] == "operations"
        )
        v.set_viewport_size(dict(width=320, height=820))
        assert v.evaluate("document.documentElement.scrollWidth<=innerWidth")
        v.get_by_text("Add to my showroom").click()
        expect(v.locator(".bay .state").first).to_have_text("Not linked", timeout=30000)
        assert (
            v.evaluate("JSON.parse(localStorage['atelier:sample:v1']).rooms[0].sources")
            == []
        )
        a.get_by_text("Withdraw exhibit").click()
        expect(a.locator("#message")).to_contain_text("Withdrawn")
        u = browser(390)
        u.goto(base + "/open-house")
        expect(u.locator("#title")).to_have_text("No room on display")
        assert not errors, errors
        print(
            "Local owner, visitor preview, disconnected copy, write denial and withdrawal OK"
        )
        b.close()
finally:
    proc.terminate()
    proc.wait()
