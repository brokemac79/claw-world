"""Build the text-free decorative window sheet from local geometry, never a live layout."""
import base64
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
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
            art = page.evaluate("""async prints => {
              const ctx = CanvasRenderingContext2D.prototype
              ctx.strokeText = ctx.fillText = () => {}
              const rooms = {}
              let seed = 7149
              Math.random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296
              const { catalogue, room } = await import('/atelier/catalogue.js')
              const { stage } = await import('/atelier/stage.js')
              const sheet = document.createElement('canvas')
              sheet.width = 6 * 320
              sheet.height = Math.ceil(catalogue.length / 6) * 208
              const c = sheet.getContext('2d')
              for (const { id, i } of catalogue) {
                const out = document.createElement('canvas')
                out.width = prints ? 580 : 512
                document.body.replaceChildren(out)
                await stage([{ r: room(id), out, side: 1 }], [], () => ({
                  state:'idle', mode:'idle', active:0, label:'', headline:'',
                  signals:{}, jobs:[], staff:[], incident:false
                }))
                if (!out.classList.contains('lit') || out.classList.contains('illustration')) throw Error(id)
                if (prints) rooms[id] = out.toDataURL('image/webp', .88).split(',')[1]
                else c.drawImage(out, i%6*320, Math.floor(i/6)*208, 320, 208)
              }
              return prints ? rooms : sheet.toDataURL('image/webp', .90).split(',')[1]
            }""", "--prints" in sys.argv)
            if "--prints" in sys.argv:
                folder = Path("hq/atelier/thumbs")
                assert set(art) == {p.stem for p in folder.glob("*.webp")}
                for name, raw in art.items():
                    (folder / (name + ".webp")).write_bytes(base64.b64decode(raw))
                print("Rendered", len(art), "unlabelled room illustrations")
            else:
                Path("hq/atelier/windows.webp").write_bytes(base64.b64decode(art))
            browser.close()
    finally:
        server.terminate()
