"""London, directly from the showroom or the standalone file. No seeded layout."""
from pathlib import Path
import os, shutil, socket, subprocess, sys
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

out = Path("screens")
out.mkdir(exist_ok=True)
offline = "--offline" in sys.argv
process = None
prefix = "offline" if offline else "london"
if offline:
    path = (out / "Claw-HQ.html").resolve()
    assert path.is_file(), "Run node scripts/showroom.mjs first"
    url = path.as_uri()
else:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}/"
    process = subprocess.Popen([shutil.which("node"), "hq/preview.mjs"],
                               env=node_env(PORT=str(port)), stdout=subprocess.PIPE)
    assert process.stdout.readline()

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/snap/bin/chromium"),
                               args=["--enable-unsafe-swiftshader"])
        a = b.new_page(viewport=dict(width=1897,height=912), reduced_motion="reduce", offline=offline)
        a.set_default_timeout(90000)
        errors = []
        def error(x):
            errors.append(str(x))
            print(x, flush=True)

        def guard(route):
            req=route.request
            if req.method == "GET" and (req.url==url if offline else req.url.startswith(url)):
                route.continue_()
            else:
                error(req.url)
                route.abort()

        a.route("**/*", guard)
        a.on("pageerror",lambda e:error(e.stack))
        a.on("console",lambda m:error(m.text[:180]) if m.type=="error" else None)
        a.on("response",lambda r:error(r.url) if r.status>=400 else None)

        def shot(name):
            a.mouse.move(2,2)
            a.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
            assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
            a.screenshot(path=str(out/f"{prefix}-{name}.png"),timeout=90000)
            assert not errors, errors

        def ready(n=17):
            expect(a.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=120000)
            expect(a.locator(".window:visible")).to_have_count(n)
            assert a.locator(".vista canvas").evaluate("c=>!!c.getContext('webgl2')")
            assert a.evaluate("document.documentElement.scrollHeight<=innerHeight+1")

        def click(name):
            a.get_by_role("button",name=name,exact=True).click()

        a.goto(url)
        ready()
        assert a.evaluate("localStorage.length===0")
        print("First render", prefix, a.evaluate("Math.round(performance.now())"),flush=True)
        assert a.locator(".landing-key b").all_text_contents()==["R","1","G","B"]
        if not offline:
            for width,height in [(1897,912),(390,844),(1280,720)]:
                a.set_viewport_size(dict(width=width,height=height))
                shot(width)
                ready()
        else:
            shot(1897)
        click("Quiet view")
        expect(a.locator(".rail")).to_be_hidden()
        shot("quiet")
        a.keyboard.press("Escape")
        click("Zoom to Headquarters")
        expect(a.locator(".window:visible")).to_have_count(8)
        shot("floor")
        click("Engineering · Error")
        expect(a.locator(".rail .reading")).to_have_text("Engineering · Error")
        shot("room")
        click("Activity")
        expect(a.locator("#panel")).to_contain_text("Release build")
        click("Close")
        click("Zoom out")
        click("Building")
        ready()
        a.locator("#replay").click()
        expect(a.locator(".tally strong")).to_have_text(["11","1","9"])
        a.locator(".jump").click()
        expect(a.locator(".caption")).to_contain_text("07:49")
        expect(a.locator(".route")).to_have_text("Engineering")
        a.keyboard.press("Escape")
        ready()
        assert a.evaluate("localStorage.length===0")
        click("Zoom to Headquarters")
        click("Engineering · Error")
        click("Edit room")
        a.get_by_label("Room name",exact=True).fill("Release lab")
        a.get_by_label("Room name",exact=True).press("Tab")
        click("Done")
        saved=a.evaluate("JSON.parse(localStorage['atelier:sample:v1'])")
        assert len(saved["rooms"])==17
        assert saved["rooms"][6]["sources"]==["job:sample6"]
        a.reload()
        expect(a.locator("#panorama")).to_be_hidden()
        assert saved==a.evaluate("JSON.parse(localStorage['atelier:sample:v1'])")
        click("Building")
        ready()
        expect(a.get_by_role("button",name="Release lab · Error")).to_be_visible()
        assert not errors, errors
        print(prefix, "scene, quiet, floor, room, return, activity, replay, edit and saved reload OK",flush=True)
        b.close()
finally:
    if process:
        process.terminate()
        process.wait()
