"""Purely fictional street; run from repository root."""

import os, shutil, subprocess, socket
from pathlib import Path
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

Path("screens").mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = "http://127.0.0.1:" + str(port)
proc = subprocess.Popen(
    [shutil.which("node"), "hq/preview.mjs"],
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
        a = b.new_page(viewport=dict(width=1440, height=1024), reduced_motion="reduce")
        errors = []
        a.on("pageerror", lambda e: errors.append(e.stack))
        a.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        a.route(
            "**/*",
            lambda r: (
                r.continue_()
                if r.request.url.startswith(url + "/") and r.request.method == "GET"
                else r.abort()
            ),
        )
        a.add_init_script("""let key='atelier:sample:v1'
  if(!localStorage.getItem(key)){
  const rooms=['post','engineering','library','control','operations','studio','treasury','news'].map((type,i)=>({key:String(i),type,name:['Post Office','Engineering','Library','Control Room','Operations','Studio','Treasury','Newsroom'][i],floor:i<4?0:1,theme:'Original',crew:'Claw',hidden:false,furniture:'Original',sources:[['job:sample0','job:sample6','job:sample5','decisions','sessions','job:sample7','job:sample4','job:sample1'][i]]}))
  localStorage.setItem(key,JSON.stringify({version:1,rooms,extras:[]}))}""")
        a.goto(url)

        def click(name):
            a.get_by_role("button", name=name, exact=True).first.click()

        click("Building")
        click("House & resident")
        a.get_by_label("Building name").fill("Lantern House")
        a.get_by_label("Resident name").fill("Scout")
        a.get_by_label("Door attendant").select_option("Robot")
        a.get_by_label("Light ·").select_option("Night")
        click("Save appearance")
        a.reload()
        click("Building")
        expect(a.locator("#hint")).to_contain_text("Scout")
        expect(a.locator(".directory .pending")).to_have_count(2)
        expect(a.locator("#desk")).not_to_contain_text("Needs you · 2")
        a.screenshot(path="screens/building.png")
        click("Quiet view")
        expect(a.locator("aside")).to_be_hidden()
        a.keyboard.press("Escape")
        expect(a.locator("aside")).to_be_visible()
        for w in [320, 390, 640, 641, 960, 961, 1440]:
            a.set_viewport_size(dict(width=w, height=880))
            assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"), w
            if w == 390:
                a.screenshot(path="screens/house-mobile.png")
        click("House & resident")
        assert a.get_by_label("Light ·").input_value() == "Night"
        a.get_by_label("Light ·").select_option("Day")
        click("Save appearance")
        expect(a.locator("#city.daylight")).to_be_visible()
        a.locator(".directory button").last.click()
        click("Enter Post Office")
        expect(a.locator(".detail .running")).to_be_visible()
        assert not errors, errors
        print(
            "Building · saved appearance, quiet mode, pending dedup, 7 widths, day/night, room entry OK"
        )
        b.close()
finally:
    proc.terminate()
    proc.wait()
