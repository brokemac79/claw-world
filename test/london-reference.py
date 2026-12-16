"""Capture the actual World > London > Inside HQ, served from static files only."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect


class World(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory="world/client", **kw)

    def log_message(self, *a):
        pass


Path("screens").mkdir(exist_ok=True)
with ThreadingHTTPServer(("127.0.0.1", 0), World) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:" + str(server.server_port)
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--enable-unsafe-swiftshader"],
    )
    a = b.new_page(viewport=dict(width=1897, height=912), reduced_motion="reduce")
    errors = []
    a.on("pageerror", lambda e: errors.append(e.stack))
    a.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

    def guard(route):
        req = route.request
        if req.method == "GET" and req.url == url + "/api/wire":
            route.fulfill(json={})
            return
        if req.method == "GET" and req.url.startswith(url + "/"):
            route.continue_()
        else:
            errors.append(req.url)
            route.abort()

    a.route("**/*", guard)
    a.goto(url + "/tour.html#hq", timeout=90000)
    frame = a.frame_locator("#interior iframe")
    expect(frame.locator("body[data-ready=yes]")).to_be_visible(timeout=120000)
    expect(frame.locator(".cell")).to_have_count(17)
    for w, h in [(1897, 912), (1280, 720), (390, 844)]:
        a.set_viewport_size(dict(width=w, height=h))
        frame.locator("#scene").evaluate(
            "el=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))"
        )
        a.screenshot(path=f"screens/original-{w}.png", timeout=90000)
        print(w, frame.locator("#scene").bounding_box(), errors, flush=True)
    assert not errors, errors
    b.close()
    server.shutdown()
