"""Replay isolation on both synthetic private HQ and the fictional showroom."""

from isolated import node_env
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os, socket, shutil, subprocess

Path("screens").mkdir(exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--enable-unsafe-swiftshader"],
    )
    for demo in (True, False):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        base = "http://127.0.0.1:" + str(port)
        proc = subprocess.Popen(
            [shutil.which("node"), "hq/preview.mjs" if demo else "test/fixture-hq.mjs"],
            env=node_env(PORT=str(port)),
            stdout=subprocess.PIPE,
        )
        try:
            assert proc.stdout.readline()
            a = b.new_page(
                viewport=dict(width=1440, height=920),
                reduced_motion="reduce",
                timezone_id="Europe/London",
            )
            a.set_default_timeout(45000)
            a.add_init_script("""const demo=location.pathname==='/'
   const r={key:'123',type:'engineering',name:'Test forge',theme:'Original',furniture:'Original',crew:'Claw',floor:0,hidden:false,sources:[demo?'job:sample6':'planner']}
   localStorage.setItem(demo?'atelier:sample:v1':'atelier:local:v1',JSON.stringify({version:1,rooms:[r],extras:[]}))""")
            errors = []
            a.on("pageerror", lambda e: errors.append(e.stack))
            a.on(
                "response", lambda r: errors.append(r.url) if r.status >= 400 else None
            )

            overlapping = False

            def guard(r):
                if r.request.method == "GET" and r.request.url.startswith(base + "/"):
                    if r.request.url.endswith("/ledger/history"):
                        assert not demo
                        if overlapping:
                            base_time = 1797145200000  # 07:00 UTC
                            def run(key, start, end):
                                row = dict(id=key, job=key, name=key,
                                           end=base_time + end * 60000,
                                           result="error", delivery="not-delivered")
                                if start:
                                    row["at"] = base_time + start * 60000
                                return row
                            r.fulfill(json=dict(at=1797149520000, complete=True, runs=[
                                run("short", 3, 5), run("long", 2, 13),
                                run("missing", None, 5), run("handoff", 5, 8),
                            ]))
                            return
                        r.fulfill(
                            json=dict(
                                at=1797149520000,
                                complete=False,
                                runs=[
                                    dict(
                                        id="fail",
                                        job="abc",
                                        name="Example invoice",
                                        end=1797148140000,
                                        result="error",
                                        delivery="delivered",
                                    )
                                ],
                            )
                        )
                    else:
                        r.continue_()
                else:
                    errors.append(r.request.url)
                    r.abort()

            a.route("**/*", guard)
            a.goto(base + ("/" if demo else "/atelier"))
            a.locator("#replay").press("Enter")
            panel = a.locator("#night")
            expect(panel.locator(".tally")).to_be_visible(timeout=18000)
            if demo:
                assert panel.locator(".tally strong").all_text_contents() == [
                    "11",
                    "1",
                    "9",
                ]
                a.screenshot(path="screens/night.png")
            else:
                expect(panel).to_contain_text("Partial history")
                expect(panel.locator(".watch span")).to_have_count(0)
            panel.get_by_text("Failures only").click()
            if demo:
                expect(panel.locator(".caption")).to_contain_text("Recorded start")
                panel.locator("input").press("ArrowRight")
                expect(panel.locator(".caption")).to_contain_text("07:49")
                expect(panel.locator(".caption")).to_contain_text("Release build")
            else:
                expect(panel.locator("input")).to_be_hidden()
            expect(panel.locator(".caption")).to_contain_text(
                "Run: Failed · Delivery: " + ("Not delivered" if demo else "Delivered")
            )
            expect(panel.locator("canvas.lit")).to_have_count(1, timeout=40000)
            expect(panel.locator(".route")).to_have_text("Test forge")
            if demo:
                a.screenshot(path="screens/replay.png")
            else:
                a.wait_for_timeout(6500)
            expect(panel.locator(".caption")).to_contain_text("Run: Failed")
            if demo:
                panel.get_by_text("Summary", exact=True).click()
                panel.locator(".option").filter(has_text="Knowledge index").click()
                slip = panel.locator(".archive-slip")
                expect(slip).to_contain_text("04:10")
                expect(slip).not_to_contain_text("Completed")
                expect(slip).not_to_contain_text("Delivery")
                panel.locator("input").press("ArrowRight")
                expect(slip.locator("dd")).to_have_text(
                    ["04:10", "04:12", "Completed", "Not requested"]
                )
                expect(panel.locator("canvas")).to_have_count(0)
                a.screenshot(path="screens/archive.png")
            a.set_viewport_size(dict(width=320, height=740))
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            a.keyboard.press("Escape")
            expect(panel).not_to_be_visible()
            expect(a.locator(".bay canvas.lit")).to_have_count(1, timeout=30000)
            if not demo:
                overlapping = True
                a.locator("#replay").click()
                panel.get_by_text("Full shift").click()
                for i, (name, minute, start) in enumerate([
                    ("long", "02", True), ("short", "03", True),
                    ("short", "05", False), ("missing", "05", False),
                    ("handoff", "05", True), ("handoff", "08", False),
                    ("long", "13", False),
                ]):
                    if i:
                        panel.locator("input").press("ArrowRight")
                    caption = panel.locator(".caption")
                    expect(caption.locator("h3")).to_have_text(name)
                    expect(caption).to_contain_text("07:" + minute)
                    if start:
                        expect(caption).not_to_contain_text("Failed")
                        expect(caption).not_to_contain_text("Delivery")
                    else:
                        expect(caption).to_contain_text("Run: Failed")
                a.keyboard.press("Escape")
            assert not errors, errors
            print("Replay, read-only return, narrow, keyboard OK:", demo)
            a.close()
        finally:
            proc.terminate()
            proc.wait()
    b.close()
