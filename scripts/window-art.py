"""Build the text-free decorative window sheet from local geometry, never a live layout."""
import base64
import os
from pathlib import Path
import shutil
import socket
import subprocess
from playwright.sync_api import sync_playwright

with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
env = {"PORT": str(port)}
if "SystemRoot" in os.environ:
    env["SystemRoot"] = os.environ["SystemRoot"]
with subprocess.Popen(
    [shutil.which("node"), "hq/preview.mjs"], env=env, stdout=subprocess.PIPE
) as server:
    try:
        assert server.stdout.readline()
        origin = f"http://127.0.0.1:{port}"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                args=["--enable-unsafe-swiftshader"],
            )
            page = browser.new_page(reduced_motion="reduce")
            # Empty document on the fixture origin. Don't run app.js, load a
            # snapshot or allow signs, labels or text on instrument panels.
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin + "/") else r.abort())
            page.route(origin + "/", lambda r: r.fulfill(content_type="text/html", body="<body></body>"))
            page.goto(origin + "/")
            raw = page.evaluate("""async () => {
              const ctx = CanvasRenderingContext2D.prototype
              ctx.strokeText = ctx.fillText = () => {}
              const { catalogue, room } = await import('/atelier/catalogue.js')
              const { stage } = await import('/atelier/stage.js')
              const sheet = document.createElement('canvas')
              sheet.width = 6 * 320
              sheet.height = Math.ceil(catalogue.length / 6) * 208
              const c = sheet.getContext('2d')
              for (const { id, i } of catalogue) {
                const out = document.createElement('canvas')
                out.width = 512
                document.body.replaceChildren(out)
                await stage([{ r: room(id), out, side: 1 }], [], () => ({
                  state:'idle', mode:'idle', active:0, label:'', headline:'',
                  signals:{}, jobs:[], staff:[], incident:false
                }))
                if (!out.classList.contains('lit')) throw Error(id)
                c.drawImage(out, i%6*320, Math.floor(i/6)*208, 320, 208)
              }
              return sheet.toDataURL('image/webp', .90).split(',')[1]
            }""")
            Path("hq/atelier/windows.webp").write_bytes(base64.b64decode(raw))
            browser.close()
    finally:
        server.terminate()
