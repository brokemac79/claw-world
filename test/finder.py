"""Find real room instances with the keyboard or a tap, never alter a mapping."""
from pathlib import Path
import os
import shutil
import socket
import subprocess
import sys
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

flat = '--no-webgl' in sys.argv
out = Path("screens/finder") / ("flat" if flat else "3d")
out.mkdir(parents=True, exist_ok=True)
errors = []
offline = Path("screens/Claw-World.html").resolve().as_uri()
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = f"http://127.0.0.1:{port}/"
proc = subprocess.Popen([shutil.which("node"), "test/fixture-hq.mjs"],
                        env=node_env(PORT=str(port)), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--disable-webgl" if flat else "--enable-unsafe-swiftshader"])

        def page(url):
            p = browser.new_page(viewport={"width": 1366, "height": 820}, reduced_motion="reduce")
            p.set_default_timeout(45000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

            def guard(route):
                req = route.request
                if req.method == "GET" and (req.url == offline if url == offline else
                        req.url.startswith(base) and not req.url.endswith(("/design", "/discover"))):
                    route.continue_()
                else:
                    errors.append(req.url)
                    route.abort()
            p.route("**/*", guard)
            p.goto(url)
            return p

        a = page(offline)
        expect(a.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=60000)
        trigger = a.locator(".rail .find-key")
        trigger.click()
        finder = a.locator(".finder")
        search = finder.get_by_role("combobox")
        expect(search).to_be_focused()
        expect(finder.locator("[aria-selected=true]")).to_contain_text("Release build")
        expect(finder.get_by_text("Failed", exact=True)).to_have_count(1)
        for w, h in [(1366, 820), (320, 568), (844, 390), (390, 844)]:
            a.set_viewport_size(dict(width=w, height=h))
            assert finder.evaluate("d => d.scrollWidth === d.clientWidth")
            a.screenshot(path=out / f"find-{w}.png")
        a.keyboard.press("ArrowDown")
        expect(finder.locator("[aria-selected=true]")).to_contain_text("Needs you")
        a.keyboard.press("ArrowUp")
        a.keyboard.press("Enter")
        expect(a.locator("#panel")).to_contain_text("Release build")
        expect(a.locator("#panel .run-trace time")).to_contain_text(["02:06 UTC", "07:49 UTC"])
        a.locator("#panel .compare-runs").click()
        expect(a.locator("#night .caption")).to_contain_text("02:06:00")
        a.get_by_role("button", name="Back to evidence").click()
        expect(a.locator("#panel .compare-runs")).to_be_focused()
        a.locator("#panel .compare-runs").click()
        a.locator("#night .finish-choices button").last.click()
        expect(a.locator("#night .caption")).to_contain_text("07:49:00 UTC")
        a.keyboard.press("Escape")
        expect(a.locator("#panel .compare-runs")).to_be_focused()
        a.keyboard.press("/")
        expect(finder).to_have_count(0)
        a.get_by_text("Visit Engineering", exact=True).click()
        expect(a.locator(".rail .reading")).to_have_text("Engineering · Error", timeout=45000)
        a.keyboard.press("Control+k")
        finder.get_by_role("button", name="Rooms").click()
        search.fill("release")
        expect(finder.get_by_role("option")).to_have_count(1)
        expect(finder.get_by_role("option")).to_contain_text("Engineering")
        search.fill("does-not-exist")
        a.keyboard.press("Enter")
        expect(finder).to_be_visible()
        a.keyboard.press("Escape")
        expect(finder).to_have_count(0)
        expect(a.locator(".rail .reading")).to_contain_text("Engineering")
        trigger.click()
        finder.get_by_text("Explore", exact=True).click()
        finder.get_by_text("Postcard studio", exact=True).click()
        expect(a.locator(".studio")).to_be_visible()
        a.keyboard.press("Escape")
        expect(a.locator(".studio")).to_have_count(0)
        trigger.click()
        a.keyboard.press("Escape")
        expect(trigger).to_be_focused()
        a.locator("#editor").click()
        for width in [320, 390, 1280]:
            a.set_viewport_size(dict(width=width, height=740))
            assert a.locator("#find").evaluate("""el => {
                const row = el.parentElement
                return row.scrollWidth === row.clientWidth && row.offsetHeight < 50
            }"""), width
        a.keyboard.press("/")
        search.fill("rounds")
        a.keyboard.press("Enter")
        expect(a.locator("#panorama.on-rounds")).to_be_visible(timeout=45000)
        a.keyboard.press("Control+k")
        expect(finder).to_have_count(0)
        assert a.evaluate("localStorage.length === 0 && !location.hash")
        a.close()
        print("PASS offline priorities, filters, evidence, room, focus, escape, gift and frozen tour")

        p = page(base + "atelier")
        expect(p.locator("#welcome")).to_be_visible()
        saved = p.evaluate("""async () => {
          const {room} = await import('/atelier/catalogue.js')
          const state = await (await fetch('/state')).json()
          const rooms = Array.from({length:10},(_,i)=>room('library'))
          rooms[0].name = 'Hidden arch'
          rooms[0].hidden = true
          rooms[0].sources = ['job:'+state.jobs.find(j=>j.name==='GitHub nightly build').id]
          rooms[1].name = rooms[2].name = 'Custom'
          rooms[9].name = 'Quiet café'
          rooms[9].sources = ['job:'+state.jobs.filter(j=>j.name==='Inbox digest')[1].id]
          return localStorage['atelier:local:v1'] = JSON.stringify({version:1,rooms,extras:[]})
        }""")
        p.reload()
        p.locator('#find').click()
        finder = p.locator(".finder")
        search = finder.get_by_role("combobox")
        expect(finder).to_contain_text('Private')
        expect(finder).not_to_contain_text('Tokyo rescue')
        expect(finder).not_to_contain_text('Hidden arch')
        expect(finder).not_to_contain_text('job:')
        finder.get_by_text("Rooms", exact=True).click()
        search.fill("Custom")
        expect(finder.get_by_role("option")).to_have_count(2)
        expect(finder.get_by_role("option").nth(1)).to_contain_text("Room 2")
        search.fill("digest 2 of 2")
        expect(finder.get_by_role("option")).to_contain_text("Quiet café")
        expect(finder.get_by_role("option")).to_contain_text("Wing 2")
        p.keyboard.press("Enter")
        expect(p.locator(".rail .reading")).to_contain_text("Quiet café", timeout=45000)
        expect(p.locator(".rail .accent")).to_be_focused()
        p.keyboard.press("/")
        search.fill("Custom")
        p.keyboard.press("Enter")
        expect(p.locator(".rail .reading")).to_contain_text("Custom", timeout=45000)
        p.keyboard.press("Control+k")
        search.fill("cafe")
        p.keyboard.press("Enter")
        expect(p.locator(".rail .reading")).to_contain_text("Quiet café", timeout=45000)
        p.keyboard.press("/")
        finder.get_by_text("Unassigned", exact=True).click()
        choice = finder.get_by_text("GitHub nightly build", exact=True)
        expect(finder).to_contain_text("Hidden room only")
        choice.click()
        expect(p.locator("#panel .option:focus")).to_contain_text("Linked to a hidden room")
        p.keyboard.press("Escape")
        p.keyboard.press("/")
        search.fill("nightly build")
        expect(finder.locator("[aria-selected=true]")).to_contain_text("Failed")
        p.keyboard.press("Enter")
        expect(p.locator("#panel")).to_contain_text("GitHub nightly build")
        expect(p.locator("#panel")).to_contain_text("Review unassigned sources")
        assert p.evaluate("localStorage['atelier:local:v1']") == saved
        assert p.url == base + "atelier"
        p.close()
        browser.close()
        assert not errors, errors
        print("PASS private fixture, accents, duplicate names, hidden sources, overflow wings and exact evidence")
finally:
    proc.terminate()
    proc.wait(timeout=10)
