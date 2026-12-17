"""Exercise only the fictional showroom: node hq/preview.mjs, then python3 test/atelier.py."""

import os, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

origin = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18818"
out = Path("screens")
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--enable-unsafe-swiftshader"],
    )
    a = b.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    a.on("pageerror", lambda e: errors.append(e.stack))
    a.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    a.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    a.on("dialog", lambda d: d.accept())

    def guard(r):
        if (
            r.request.method == "GET"
            and r.request.url.startswith(origin + "/")
            and not r.request.url.endswith(("/state", "/design", "/discover"))
        ):
            r.continue_()
        else:
            errors.append(r.request.url)
            r.abort()

    a.route("**/*", guard)
    a.set_default_timeout(45000)

    def click(s):
        a.get_by_role("button", name=s, exact=True).first.click()

    def cap(name, n=4):
        expect(a.locator("canvas.lit")).to_have_count(n, timeout=45000)
        a.wait_for_timeout(350)
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors
        a.screenshot(path=str(out / (name + ".png")))

    def saved():
        return a.evaluate("JSON.parse(localStorage['atelier:sample:v1'])")

    a.goto(origin + "/")
    assert a.locator("html[data-demo]").count()
    click("Edit HQ")
    # Exercise the original four-room starter explicitly, not the flagship tour.
    click("Layouts")
    a.locator(".option").filter(has_text="Personal Assistant").first.click()
    click("Use layout")
    cap("assistant")
    for w in [320, 390, 640, 768, 961, 1366]:
        a.set_viewport_size({"width": w, "height": 860})
        cap("at-" + str(w))
    click("Enter Post Office")
    cap("post", 1)
    click("Edit room")
    a.locator("#panel input").first.fill("Sorting office")
    a.locator("#panel input").first.press("Tab")
    a.locator("#panel select").nth(1).select_option("Lagoon")
    a.locator("#panel select").nth(2).select_option("Botanicals")
    assert saved()["rooms"][1]["sources"] == ["job:sample0"]
    click("Duplicate")
    assert saved()["rooms"][2]["sources"] == []
    click("Edit room")
    a.locator("#panel select").first.select_option("1")
    a.locator("#panel input[type=checkbox]").first.check()
    click("Done")
    click("‹ Floor")
    cap("copy", 1)
    a.reload()
    click("Floor 1")
    click("Enter Sorting office copy")
    click("Edit room")
    click("Hide")
    assert saved()["rooms"][2]["hidden"]
    click("Arrange rooms")
    a.locator(".record").first.get_by_text("↓").click()
    assert saved()["rooms"][0]["name"] == "Sorting office"
    click("Close")
    a.locator("#plus").click()
    click("Import blueprint")
    a.locator("textarea").fill(Path("examples/greenhouse.json").read_text())
    click("Review")
    click("Save to catalogue")
    a.locator(".option").first.click()
    assert saved()["rooms"][-1]["sources"] == ["feed:seedlings"]
    click("Edit room")
    click("Remove")
    assert len(saved()["rooms"]) == 5
    second = b.new_page(reduced_motion="reduce")
    second.goto(origin + "/")
    assert second.evaluate("localStorage.getItem('atelier:sample:v1')===null")
    second.close()
    for name in [
        "Developer",
        "Small Business",
        "Content Creator",
        "Power User",
        "Custom",
    ]:
        click("Layouts")
        a.locator(".option").filter(has_text=name).first.click()
        click("Use layout")
        cap(name.replace(" ", ""), 0 if name == "Custom" else 4)
        if name == "Custom":
            click("Close")
        print(name, flush=True)
    a.locator("#design").click()
    click("Review rooms & links →")
    click("Accept & link 11")
    cap("suggested")
    assert len(saved()["rooms"]) == 12
    a.evaluate("""async()=>{const {catalogue,layout}=await import('/atelier/catalogue.js')
 localStorage['atelier:sample:v1']=JSON.stringify({version:1,extras:[],rooms:layout(catalogue.map(d=>d.id))})}""")
    a.reload()
    for k in range(10):
        if k:
            click("Floor " + str(k))
        cap("group" + str(k), 3 if k == 9 else 4)
        if os.getenv("HQ_THUMBS") == "1":
            import base64

            directory = Path("hq/atelier/thumbs")
            directory.mkdir(exist_ok=True)
            images = a.evaluate("""async()=>{const {catalogue}=await import('/atelier/catalogue.js');return [...document.querySelectorAll('.bay canvas')].map(el=>{
    const c=document.createElement('canvas');c.width=288;c.height=187;c.getContext('2d').drawImage(el,0,0,288,187)
    const name=el.closest('button').querySelector('b').textContent
    return [catalogue.find(d=>d.name===name).id,c.toDataURL('image/webp',.88).split(',')[1]]
   })}""")
            for id, raw in images:
                (directory / (id + ".webp")).write_bytes(base64.b64decode(raw))
        print("Rendered", k, a.locator(".plate b").all_text_contents(), flush=True)
    assert not errors, errors
    b.close()
