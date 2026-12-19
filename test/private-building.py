"""Regression: Classic's native cutaway and a personalised synthetic HQ, no real CLI."""

import os
import shutil
import socket
import time
import subprocess
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}"
proc = subprocess.Popen(
    [shutil.which("node"), "test/fixture-hq.mjs"],
    env=node_env(PORT=str(port)),
    stdout=subprocess.PIPE,
)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        a = b.new_page(viewport=dict(width=1280, height=720), reduced_motion="reduce")
        a.set_default_timeout(90000)
        errors = []

        def guard(route):
            req = route.request
            if (
                req.method == "GET"
                and req.url.startswith(url + "/")
                and not req.url.endswith(("/design", "/discover"))
            ):
                route.continue_()
            else:
                errors.append(req.url)
                route.abort()

        a.route("**/*", guard)
        a.on("pageerror", lambda e: errors.append(e.stack))
        a.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        a.goto(url + "/overview#building")
        expect(a.locator("#cutaway[data-view=building] .cell")).to_have_count(
            17, timeout=90000
        )
        a.locator(".deck-key").first.click()
        expect(a.locator("#cutaway[data-view=floor] .cell:visible")).to_have_count(2)
        a.keyboard.press("Escape")
        expect(a.locator("#cutaway[data-view=building]")).to_be_visible()
        expect(a.locator(".cell.fault[data-room=engineering]")).to_be_visible()
        # The failed build is a current incident in Engineering. Classic
        # replays a delivery route; other rooms must not keep live lamps.
        a.keyboard.press("Escape")
        expect(a.locator("#cutaway")).to_be_hidden()
        a.evaluate("""async()=>{
          const {T}=await import('/loft/kit.js')
          const after=T.Scene.prototype.onAfterRender
          window.lastLamps=new Map()
          T.Scene.prototype.onAfterRender=function(...args){
            after.apply(this,args)
            const lamp=this.getObjectByName('room-alarm')
            if(lamp)lastLamps.set(this.id,lamp.visible)
          }
          document.querySelector('#watch').click()
        }""")
        expect(a.locator("#live")).to_be_visible()
        # Chrome can block the eval used by wait_for_function after switching
        # scenes. Inspect the captured frames without relaxing the app CSP.
        def check_lamps(replay):
            end = time.monotonic() + 90
            while time.monotonic() < end:
                values = a.evaluate("() => [...lastLamps.values()]")
                expected = (len(values) == 8 and not any(values)) if replay else any(values)
                if expected:
                    return
                time.sleep(.05)
            raise AssertionError(("No expected alarm frame", replay, values))

        check_lamps(True)
        a.locator("#live").click()
        check_lamps(False)
        print("Classic native cutaway, replay and live return OK", flush=True)
        a.goto(url + "/atelier")
        expect(a.locator("#welcome")).to_be_visible()
        assert a.evaluate("localStorage.getItem('atelier:local:v1')===null")
        # Build a V8 saved fixture using the synthetic inventory's own stable ID.
        prior = a.evaluate("""async()=>{
          const {room}=await import('/atelier/catalogue.js')
          const state=await (await fetch('/state')).json()
          const job=state.jobs.find(j=>j.name==='GitHub nightly build')
          const running=state.jobs.find(j=>j.active)
          const rooms=[room('engineering'),room('engineering',1),room('post'),room('post',5)]
          rooms[0].name='Release lab'
          rooms[0].sources=['job:'+job.id, 'job:'+running.id, 'sessions']
          rooms[1].name='Spare bench'
          rooms[2].hidden=true
          rooms[3].name='Sorting hall'
          const saved=JSON.stringify({version:1,rooms,extras:[]})
          localStorage['atelier:local:v1']=saved
          return saved
        }""")
        a.reload()
        expect(a.locator("#panorama")).to_be_hidden()
        a.get_by_role("button", name="Building", exact=True).click()
        ready = a.locator("#panorama[data-ready=yes]")
        expect(ready).to_be_visible(timeout=90000)
        expect(a.locator(".window")).to_have_count(2)
        expect(a.get_by_role("button", name="Release lab · Error")).to_be_visible(
            timeout=30000
        )
        expect(a.get_by_role("button", name="Spare bench · Not linked")).to_be_visible()
        # A running job and a waiting session must not hide a failed run.
        for _ in range(2):
            a.get_by_role("button", name="Release lab · Error").click()
        a.get_by_role("button", name="Activity", exact=True).click()
        evidence = a.locator("#panel .room-signal")
        expect(evidence).to_contain_text("GitHub nightly build")
        expect(evidence).to_contain_text("1 failed　·　1 running　·　1 waiting")
        a.keyboard.press("Escape")
        a.locator(".rail .route-building").click()
        a.get_by_role("button", name="Wing 1 / 2").click()
        expect(ready).to_be_visible(timeout=90000)
        expect(a.locator(".window")).to_have_count(1)
        # The early warning points back to the correct instance in another wing.
        alert = a.get_by_role("button", name="1 failed · Review Release lab")
        alert.click()
        expect(a.get_by_role("button", name="Activity", exact=True)).to_be_focused()
        expect(a.locator(".rail .reading")).to_have_text("Release lab · Error")
        a.locator(".rail .route-building").click()
        a.get_by_role("button", name="Wing 1 / 2").click()
        expect(ready).to_be_visible(timeout=90000)
        a.get_by_role("button", name="Sorting hall · Not linked").click()
        a.get_by_role("button", name="Sorting hall · Not linked").click()
        expect(a.locator(".rail .reading")).to_have_text("Sorting hall · Not linked")
        a.get_by_role("button", name="Edit HQ").click()
        assert prior == a.evaluate("localStorage['atelier:local:v1']")
        assert not errors, errors
        print(
            "Private fixture: only saved rooms, stable IDs, hidden exclusion, overflow, no discovery or writes OK"
        )
        b.close()
finally:
    proc.terminate()
    proc.wait()
