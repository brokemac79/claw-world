"""London, directly from the showroom or the standalone file. No seeded layout."""

from pathlib import Path
import os
import shutil
import socket
import subprocess
import sys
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
    process = subprocess.Popen(
        [shutil.which("node"), "hq/preview.mjs"],
        env=node_env(PORT=str(port)),
        stdout=subprocess.PIPE,
    )
    assert process.stdout.readline()

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        a = b.new_page(
            viewport=dict(width=1897, height=912),
            reduced_motion="reduce",
            offline=offline,
        )
        a.set_default_timeout(90000)
        errors = []

        def error(x):
            errors.append(str(x))
            print(x, flush=True)

        def guard(route):
            req = route.request
            if req.method == "GET" and (
                req.url == url if offline else req.url.startswith(url)
            ):
                route.continue_()
            else:
                error(req.url)
                route.abort()

        a.route("**/*", guard)
        a.on("pageerror", lambda e: error(e.stack))
        a.on("console", lambda m: error(m.text[:180]) if m.type == "error" else None)
        a.on("response", lambda r: error(r.url) if r.status >= 400 else None)

        def shot(name):
            a.mouse.move(2, 2)
            a.evaluate(
                "()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))"
            )
            assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
            a.screenshot(path=str(out / f"{prefix}-{name}.png"), timeout=90000)
            assert not errors, errors

        def ready(n=17):
            expect(a.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=120000)
            expect(a.locator(".window:visible")).to_have_count(n)
            assert a.locator(".vista canvas").evaluate("c=>!!c.getContext('webgl2')")
            assert a.evaluate("document.documentElement.scrollHeight<=innerHeight+1")

        def click(name):
            a.get_by_role("button", name=name, exact=True).click()

        a.goto(url)
        ready()
        assert a.evaluate("localStorage.length===0")
        print(
            "First render",
            prefix,
            a.evaluate("Math.round(performance.now())"),
            flush=True,
        )
        assert a.locator(".landing-key b").all_text_contents() == ["R", "1", "G", "B"]
        if not offline:
            for width, height in [(1897, 912), (390, 844), (1280, 720)]:
                a.set_viewport_size(dict(width=width, height=height))
                shot(width)
                ready()
                if width == 390:
                    click("Zoom to Headquarters")

                    def columns():
                        return a.locator(".landings").evaluate(
                            "el=>getComputedStyle(el).gridTemplateColumns.split(' ').length"
                        )

                    shot("phone-floor")
                    assert columns() == 2
                    a.set_viewport_size(dict(width=844, height=390))
                    shot("landscape")
                    assert columns() == 4
                    a.set_viewport_size(dict(width=390, height=844))
                    click("Engineering · Error")
                    shot("phone-room")
                    expect(
                        a.get_by_role("button", name="Edit room")
                    ).to_be_in_viewport()
                    a.keyboard.press("Escape")
                    a.keyboard.press("Escape")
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
        expect(a.locator(".tally strong")).to_have_text(["11", "1", "9"])
        a.locator(".jump").click()
        expect(a.locator(".caption")).to_contain_text("07:49")
        expect(a.locator(".route")).to_have_text("Engineering")
        a.keyboard.press("Escape")
        ready()
        assert a.evaluate("localStorage.length===0")
        # Dragging a window must not trigger its tap handler.
        tile = a.locator(".window[data-room=engineering]")
        pos = tile.bounding_box()
        start = pos["x"] + pos["width"] / 2
        y = pos["y"] + pos["height"] / 2
        a.mouse.move(start, y)
        a.mouse.down()
        a.mouse.move(start + 55, y, steps=3)
        a.mouse.up()
        assert abs(tile.bounding_box()["x"] - pos["x"]) > 3
        ready()
        tile.click()
        expect(a.locator(".window:visible")).to_have_count(8)
        click("Engineering · Error")
        click("Edit room")
        a.get_by_label("Room name", exact=True).fill("Release lab")
        a.get_by_label("Room name", exact=True).press("Tab")
        click("Done")
        saved = a.evaluate("JSON.parse(localStorage['atelier:sample:v1'])")
        assert len(saved["rooms"]) == 17
        assert saved["rooms"][6]["sources"] == ["job:sample6"]
        a.reload()
        expect(a.locator("#panorama")).to_be_hidden()
        assert saved == a.evaluate("JSON.parse(localStorage['atelier:sample:v1'])")
        a.locator("header .brand").click()
        ready()
        assert a.url == url
        expect(a.get_by_role("button", name="Release lab · Error")).to_be_visible()
        if "--watch" in sys.argv:
            a.emulate_media(reduced_motion="no-preference")
            a.locator("#replay").click()
            expect(a.locator(".watch span")).to_have_text("≈ 42s")
            # Record before clicking: a slow first draw can stall the Playwright caller.
            a.evaluate("""()=>{
                window.cues=[]
                const observer=new MutationObserver(()=>{
                    const caption=document.querySelector('.caption')
                    if (!caption || caption.innerText===cues.at(-1)?.text) return
                    cues.push({ms:performance.now(), text:caption.innerText})
                })
                observer.observe(document.querySelector('#night'), {childList:true,subtree:true})
            }""")
            a.locator(".watch").click()
            expect(a.locator(".caption")).to_contain_text("18 / 18", timeout=110000)
            cues = a.evaluate("window.cues")
            assert len(cues) == 18
            for i, cue in enumerate(cues):
                assert f"{i + 1} / 18" in cue["text"]
                if i % 2 == 0:
                    assert (
                        "Recorded start" in cue["text"]
                        and "Delivery" not in cue["text"]
                    )
            assert "07:49" in cues[-1]["text"] and "Failed" in cues[-1]["text"]
            elapsed = (cues[-1]["ms"] - cues[0]["ms"]) / 1000
            print(
                f"Uninterrupted: 18 cues, {elapsed:.2f}s to final cue; displayed ≈ 42s",
                flush=True,
            )
            expect(a.locator(".projector canvas.lit")).to_have_count(1, timeout=60000)
            assert 41.5 <= elapsed < 46, elapsed
        assert not errors, errors
        print(
            prefix,
            "scene, quiet, floor, room, return, activity, replay, edit and saved reload OK",
            flush=True,
        )
        b.close()
finally:
    if process:
        process.terminate()
        process.wait()
