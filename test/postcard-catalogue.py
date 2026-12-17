"""Render the whole postcard catalogue through the allowlisted local preview."""
import os
import shutil
import socket
import subprocess
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = f"http://127.0.0.1:{port}/"
proc = subprocess.Popen([shutil.which("node"), "hq/preview.mjs"], env=node_env(PORT=str(port)), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        page.goto(base)
        expect(page.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=90000)
        page.get_by_label("Zoom to Headquarters").click()
        page.locator(".window[data-room=engineering]").click()
        page.locator(".rail").get_by_text("Postcard", exact=True).click()
        expect(page.locator(".gift a")).to_be_visible(timeout=45000)
        page.emulate_media(reduced_motion="no-preference")
        page.locator(".gift-globe").click()
        page.wait_for_function("""() => document.querySelector('.gift-snow')
            .getContext('2d').getImageData(0,0,600,600).data.some(x => x)""")
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_function("() => matchMedia('(prefers-reduced-motion: reduce)').matches", timeout=15000)
        expect(page.locator(".gift-globe")).to_be_disabled(timeout=20000)
        # The open modal stops live building paints during the catalogue run.
        names = page.evaluate("""async () => {
          const { catalogue } = await import('/atelier/catalogue.js')
          return catalogue.map(d => d.id)
        }""")
        assert len(names) == 39
        for name in names:
            result = page.evaluate("""async id => {
                const { postcard } = await import('/atelier/snow.js')
                const { readCard } = await import('/atelier/postcard.js')
                const v = { version: 1, kind: 'visual', design: id, theme: 'Bordeaux',
                            furniture: 'Record player', crew: 'Ant' }
                const { png, canvas } = await postcard(v)
                if (canvas.width !== 1200 || png.size < 90000) throw Error(id+' bad render')
                const bytes = new Uint8Array(await png.arrayBuffer())
                return readCard(bytes)
            }""", name)
            assert result['design'] == name and result['crew'] == 'Ant', result
        assert not errors, errors
        print("PASS all 39 PNG renders and readbacks, phone shake and reduced motion")
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
