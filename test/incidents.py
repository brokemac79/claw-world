"""Normal HQ with a synthetic, changing /state. No OpenClaw or external requests."""

import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from isolated import node_env

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = "http://127.0.0.1:" + port
server = subprocess.Popen(
    [shutil.which("node"), "test/fixture-hq.mjs"],
    env=node_env(PORT=port),
    stdout=subprocess.PIPE,
)
out = Path("screens")
out.mkdir(exist_ok=True)
try:
    assert server.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"],
        )
        p = browser.new_page(
            viewport={"width": 320, "height": 568}, reduced_motion="reduce"
        )
        p.set_default_timeout(60000)
        errors = []
        p.on("pageerror", lambda _: errors.append("script"))
        now = int(time.time() * 1000)
        name = "Synthetic <b>schedule</b>"
        jobs = [dict(id=key, name=name) for key in ("first-key", "second-key")]

        def row(minute, result, delivery, job="first-key"):
            return dict(
                id=str(minute),
                job=job,
                name=name,
                result=result,
                delivery=delivery,
                end=now - minute * 60000,
            )

        runs = [
            row(30, "ok", "delivered"),
            row(15, "error", "delivered"),
            row(10, "error", "not-delivered"),
            row(7, "error", "unknown", "second-key"),
            row(4, "ok", "not-requested", "second-key"),
        ]
        state = dict(ok=True, jobs=jobs, runs=runs, activity={"time": now, "staff": []})

        http_status = 200

        def guard(route):
            req = route.request
            if (
                req.method != "GET"
                or not req.url.startswith(origin + "/")
                or "?" in req.url
                or any(
                    k in req.url
                    for k in (
                        "first-key",
                        "second-key",
                        "Synthetic",
                        "/ledger",
                        "/discover",
                        "/design",
                    )
                )
            ):
                errors.append("request")
                route.abort()
            elif req.url == origin + "/state":
                t = int(time.time() * 1000)
                route.fulfill(
                    status=http_status, json={"time": t, "serverTime": t, **state}
                )
            else:
                route.continue_()

        p.route("**/*", guard)
        p.goto(origin + "/atelier")
        saved = p.evaluate("""async () => {
          const {room}=await import('/atelier/catalogue.js')
          const rooms=[room('post'),room('engineering'),room('scheduler')]
          rooms[0].hidden=true
          rooms[0].sources=['job:first-key']
          rooms[1].sources=['job:first-key','job:second-key','receipts']
          rooms[2].sources=['planner']
          return localStorage['atelier:local:v1']=JSON.stringify({version:1,rooms,extras:[]})
        }""")
        p.reload()
        p.goto(origin + "/atelier#attention")
        p.get_by_role("button", name="Activity", exact=True).click()
        drawer = p.locator("#drawer")
        panel = p.locator("#panel")
        pin = panel.locator(".room-signal")
        trace = panel.locator(".run-trace").first
        expect(drawer.locator("#title")).to_have_text("Engineering")
        expect(pin).to_contain_text("1 of 2")
        alert = p.locator("#priority")
        light = p.locator(".window.priority")
        expect(alert).to_have_accessible_name("1 failed run · 2 rooms · Review Engineering")
        expect(light).to_have_count(1)
        expect(light).to_have_attribute("data-room", "engineering")
        expect(pin).to_contain_text("not delivered")
        expect(trace.locator(".error")).to_have_count(2)
        expect(trace.locator(".completed")).to_have_count(1)
        expect(trace).to_contain_text("Delivery reported")
        expect(pin.locator("strong b")).to_have_count(0)

        def capture(label):
            assert drawer.evaluate("d=>d.scrollWidth<=d.clientWidth")
            p.screenshot(path=out / ("incident-" + label + ".png"))

        capture("small")
        drawer.evaluate("d=>d.scrollTop=d.scrollHeight")
        expect(pin).to_be_in_viewport(ratio=1)
        panel.locator(".other-runs summary").click()
        other = panel.locator(".other-runs")
        expect(other).to_contain_text("2 of 2")
        expect(other).to_contain_text("Run recovered")
        expect(other).to_contain_text("Not requested")
        ask = panel.locator(".ask-local")
        ask.locator("summary").click()
        expect(ask.locator("code")).to_have_text(origin + "/atelier#attention")
        assert all(
            term not in ask.inner_text() for term in ("first-key", "second-key", name)
        )
        runs.append(row(1, "ok", "not-delivered"))
        expect(pin).to_have_count(0, timeout=16000)
        expect(alert).to_be_hidden()
        expect(light).to_have_count(0)
        expect(ask.locator("code")).to_have_count(0)
        expect(ask.locator("summary")).to_be_focused()
        expect(other).to_have_attribute("open", "")
        drawer.evaluate("d=>d.scrollTop=0")
        expect(trace).to_contain_text("Run recovered")
        expect(trace.locator("li").last).to_contain_text("Not delivered")
        p.set_viewport_size({"width": 1280, "height": 760})
        capture("recovered")
        # A fresh-looking error body isn't a reading. A malformed response
        # must clear the drawer and not kill the normal polling loop.
        runs.pop()
        http_status = 503
        expect(panel).to_contain_text("No fresh run history", timeout=16000)
        expect(pin).to_have_count(0)
        http_status = 200
        expect(pin).to_have_count(1, timeout=16000)
        state["ok"] = None
        state["activity"] = {"staff": "invalid"}
        expect(panel).to_contain_text("No fresh run history", timeout=16000)
        expect(pin).to_have_count(0)
        state.update(ok=True, activity=None)
        expect(pin).to_have_count(1, timeout=16000)
        runs.append({**runs[2], "id": "tied", "result": "ok"})
        expect(panel).to_contain_text("Conflicting records", timeout=16000)
        expect(pin).to_have_count(0)
        expect(alert).to_be_hidden()
        expect(light).to_have_count(0)
        expect(p.locator(".rail .reading")).not_to_contain_text("Error")
        state["time"] = now - 80000
        expect(panel).to_contain_text("No fresh run history", timeout=16000)
        expect(panel.locator(".run-history")).to_have_count(0)
        assert name not in panel.inner_text()
        assert p.evaluate("localStorage['atelier:local:v1']") == saved
        assert not errors
        browser.close()
        print("Activity phone, live recovery, stale, links and privacy OK")
finally:
    server.terminate()
    server.wait(timeout=10)
