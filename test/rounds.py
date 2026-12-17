"""Morning rounds via an offline showroom and a disposable private fixture."""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys

from playwright.sync_api import expect, sync_playwright
from isolated import node_env

node = shutil.which("node")
showroom = Path("screens/Claw-World.html").resolve().as_uri()
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = "http://127.0.0.1:" + port
env = node_env(PORT=port)
proc = subprocess.Popen([node, "test/fixture-hq.mjs"], env=env, stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    result = json.loads(subprocess.check_output([node, "scripts/brief.mjs"], env=env, timeout=40))
    assert result["rounds"] == origin + "/atelier#rounds"
    assert result["waitingSessions"] == 1
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"],
        )
        for demo in (True, False):
            page = browser.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            page.set_default_timeout(55000)
            errors = []
            page.on("pageerror", lambda e: errors.append(e.stack))
            page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

            def guard(route):
                req = route.request
                if req.method == "GET" and (req.url == showroom if demo else
                        req.url.startswith(origin + "/") and not req.url.endswith(("/design", "/discover"))):
                    route.continue_()
                else:
                    errors.append(req.url)
                    route.abort()

            def capture(name):
                page.wait_for_timeout(350)
                page.screenshot(path="screens/rounds-" + name + ".png")
                assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth + 1 &&
                    document.documentElement.scrollHeight <= innerHeight + 1"""), name

            page.route("**/*", guard)
            ready = page.locator("#panorama[data-ready=yes]")
            tour = page.locator(".rounds")
            story = tour.locator(".rounds-story")
            play = tour.get_by_role("button", name="Play", exact=True)
            forward = tour.get_by_role("button", name="Next →", exact=True)
            key = page.get_by_role("button", name="Morning rounds", exact=True)
            page.goto(showroom if demo else result["rounds"])
            ready.wait_for()
            expect(page.locator(".vista.illustrated")).to_have_count(int("--no-webgl" in sys.argv))
            if demo:
                capture("landing")
                key.click()
                expect(story).to_contain_text("Simulated")
                expect(story).to_contain_text("11 schedules")
                expect(play).to_be_hidden()
                expect(page.locator(".film-key")).to_be_hidden()
                capture("start")
                forward.click()
                expect(story).to_contain_text("Film edit finished. Delivery was reported.")
                expect(story).to_contain_text("Studio")
                page.keyboard.press("ArrowLeft")
                expect(story).to_contain_text("11 schedules")
                page.keyboard.press("ArrowRight")
            else:
                expect(story).to_contain_text("Private")
                expect(story).to_contain_text("3 schedules")
            forward.click()
            expect(story).to_contain_text("Decision waiting")
            expect(story).to_contain_text("Agents")
            forward.click()
            target = "Engineering" if demo else "Repairs"
            expect(story).to_contain_text(target)
            expect(story).to_contain_text("Latest run failed")
            expect(story).to_contain_text("not delivered" if demo else "Delivery was reported")
            expect(page.locator(".rail .reading")).to_contain_text(target + " · Error")
            capture("engineering" if demo else "repairs")
            if demo:
                for width, height in [(390, 844), (667, 375), (320, 568)]:
                    page.set_viewport_size({"width": width, "height": height})
                    capture(str(width))
            tour.get_by_role("button", name="Stay here").click()
            expect(tour).to_have_count(0)
            activity = page.get_by_role("button", name="Activity", exact=True)
            expect(activity).to_be_focused()
            activity.click()
            expect(page.locator("#panel")).to_contain_text("Release build" if demo else "GitHub nightly build")
            page.keyboard.press("Escape")
            page.locator(".rail .route-building").click()
            key.click()
            page.keyboard.press("Escape")
            expect(key).to_be_focused()
            assert not page.evaluate("localStorage.length")
            if demo:
                capture("small")
                page.emulate_media(reduced_motion="no-preference")
                key.click()
                play.click()
                expect(tour.get_by_role("button", name="Pause")).to_be_visible()
                expect(story).to_contain_text("Film edit", timeout=20000)
                # Dragging the camera stops the automatic walkthrough.
                area = page.locator(".vista").bounding_box()
                page.mouse.move(area["width"] / 2, area["y"] + area["height"] / 2)
                page.mouse.down()
                page.mouse.move(area["width"] * .65, area["y"] + area["height"] / 2)
                page.mouse.up()
                expect(play).to_be_visible()
                play.click()
                page.emulate_media(reduced_motion="reduce")
                expect(play).to_be_hidden()
                expect(tour.get_by_role("button", name="Pause")).to_be_hidden()
                page.keyboard.press("Escape")
            else:
                saved = page.evaluate("""async () => {
                    const {room} = await import('/atelier/catalogue.js')
                    const state = await (await fetch('/state')).json()
                    const job = state.jobs.find(j => j.name === 'GitHub nightly build')
                    const rooms = [room('agents'), room('maintenance'), room('library', 5)]
                    rooms[1].hidden = true
                    rooms[2].sources = ['job:' + job.id]
                    rooms[2].name = 'Release lab'
                    const plan = JSON.stringify({version: 1, rooms, extras: []})
                    localStorage['atelier:local:v1'] = plan
                    return plan
                }""")
                page.reload()
                ready.wait_for()
                for name in ["Agents", "Release lab", "Agents", "Release lab"]:
                    page.keyboard.press("ArrowLeft" if name == "Agents" and "Release lab" in story.inner_text()
                                        else "ArrowRight")
                    ready.wait_for()
                    expect(story).to_contain_text(name)
                    expect(page.locator(".rail .reading")).to_contain_text(name)
                expect(page.locator(".window:visible")).to_have_count(1)
                assert saved == page.evaluate("localStorage['atelier:local:v1']")
                # Simulate a new successful run arriving during the briefing.
                def recovery(route):
                    response = route.fetch()
                    state = response.json()
                    previous = state["runs"][0]
                    state["runs"].insert(0, {**previous, "result": "ok", "id": "recovered",
                                              "end": state["serverTime"]})
                    route.fulfill(response=response, json=state)

                page.route(origin + "/state", recovery)
                with page.expect_response(origin + "/state", timeout=15000):
                    page.wait_for_timeout(100)
                expect(story).to_contain_text("Latest run failed")
                expect(page.locator(".rail .reading")).to_contain_text("Release lab · Error")
                page.keyboard.press("Escape")
                expect(activity).to_be_focused()
                expect(page.locator(".rail .reading")).to_contain_text("Release lab · Completed")
                page.locator(".rail .route-building").click()
                key.click()
                forward.click()
                expect(story).to_contain_text("Back on track")
                expect(story).to_contain_text("passed after a failed run")
            assert not errors, errors
            print("Rounds OK", "offline" if demo else "fixture", flush=True)
            page.close()
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
