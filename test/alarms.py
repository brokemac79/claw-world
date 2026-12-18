"""Only synthetic HQ readings. Also run with --no-webgl for the illustrated street."""
import json
import os
import shutil
import socket
import subprocess
import sys

from isolated import node_env
from playwright.sync_api import expect, sync_playwright

flat = "--no-webgl" in sys.argv
now = 1797163200000
failure = dict(id="one", job="a", name="Build", end=now-90000, result="error", delivery="delivered")
state = dict(time=now, serverTime=now, ok=True, jobs=[dict(id="a", name="Build")],
             runs=[failure], activity=dict(time=now, staff=[dict(id="review", waiting=True)]))


def room(key, design, *sources):
    return dict(key=str(key), type=design, name=design.title(), sources=list(sources),
                theme="Original", furniture="Original", crew="Claw", floor=0, hidden=False)


saved = json.dumps(dict(version=1, extras=[], rooms=[
    room(1, "engineering", "job:a"), room(2, "scheduler", "planner"),
    room(3, "agents", "decisions"), room(4, "studio"),
]))


def exercise(page, base):
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))

    def local(route):
        req = route.request
        if req.method == "GET" and req.url.startswith(base + "/"):
            if req.url == base + "/state":
                return route.fulfill(json=state)
            if req.url.startswith((base + "/atelier", base + "/loft", base + "/three", base + "/voyage/")) or req.url.endswith(".woff2"):
                return route.continue_()
        errors.append(req.url)
        route.abort()

    page.route("**/*", local)
    page.add_init_script("localStorage.setItem('atelier:local:v1'," + json.dumps(saved) + ")")
    page.goto(base + "/atelier#shift")
    root = page.locator("#panorama")
    expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
    expect(root.locator(".vista.illustrated")).to_have_count(int(flat))
    faults = root.locator(".window.fault")
    alert = root.locator("#priority")
    expect(alert).to_have_accessible_name("1 failed run · 2 rooms · Review Engineering")
    expect(faults).to_have_count(2)
    expect(root.locator(".window.priority")).to_have_count(1)
    expect(root.locator("[data-room=agents]")).to_have_attribute("data-state", "pending")
    expect(root.locator("[data-room=studio]")).to_have_attribute("data-state", "disconnected")
    assert faults.evaluate_all("els=>els.every(el=>getComputedStyle(el).boxShadow!=='none')")
    if not flat:
        # Inspect actual scene draws, not changes to the skyline or camera.
        page.evaluate("""async()=>{
          const {T}=await import('/loft/kit.js')
          const gl=document.querySelector('.vista canvas').getContext('webgl2')
          if(!gl||gl.isContextLost())throw Error('WebGL 2 required')
          window.lamps=new Map()
          const after=T.Scene.prototype.onAfterRender
          T.Scene.prototype.onAfterRender=function(...args){
            after.apply(this,args)
            const lamp=this.getObjectByName('room-alarm')||this.getObjectByName('entrance-alarm')
            if(!lamp)return
            const samples=lamps.get(lamp)||[]
            samples.push(lamp.visible ? lamp.getObjectByProperty('isSprite',true).material.opacity : 0)
            lamps.set(lamp,samples)
          }
        }""")

    def redraw(count):
        if flat:
            # Single-storey illustration: the dome is just above the front step.
            page.wait_for_function("""lit=>{
              const c=document.querySelector('.vista canvas')
              const scale=Math.min(c.width/1060,c.height/640)
              const [r,g,b]=c.getContext('2d').getImageData(c.width/2,c.height/2+40*scale,1,1).data
              return (r>220 && g<105 && b<70)===lit
            }""", arg=bool(count))
            return
        page.evaluate("lamps.clear()")
        for n in range(1, 4):
            page.set_viewport_size(dict(width=980+10*n, height=680))
            page.wait_for_function("""n=>[...lamps.keys()].filter(l=>l.name==='room-alarm').length===4 &&
                 [...lamps.values()].every(a=>a.length>=n)""", arg=n)
        assert page.evaluate("""n=>{
          const active=[...lamps].filter(([,a])=>a.at(-1)>0)
          return active.length===n && (!n || active.some(([l])=>l.name==='entrance-alarm')) &&
            active.every(([,a])=>new Set(a).size===1)
        }""", count)

    redraw(3)
    print("Two affected rooms, one count, reduced motion OK")
    page.emulate_media(reduced_motion="no-preference")
    if not flat:
        page.evaluate("""async()=>{
          const {T}=await import('/loft/kit.js')
          const {atmosphere}=await import('/loft/life.js')
          const scene=new T.Scene(), paint=atmosphere(scene,{id:'engineering'})
          const lamp=scene.getObjectByName('room-alarm')
          const samples=Array.from({length:121},(_,i)=>{
            paint({incident:true},i/30)
            return lamp.getObjectByProperty('isSprite',true).material.opacity
          })
          const peaks=samples.filter((x,i)=>x>samples[i-1] && x>samples[i+1])
          if(peaks.length!==2||Math.min(...samples)<=0)throw Error('Expected 2 gentle pulses in 4s')
          for(const flag of ['postcard','offline','replaying']){
            paint({incident:true,[flag]:true},1)
            if(lamp.visible)throw Error('Unexpected lamp: '+flag)
          }
          lamps.clear()
        }""")
        page.wait_for_function("""()=>[...lamps.values()].filter(a=>new Set(a).size>2).length===3""")
    root.locator(".still-key").click()
    expect(alert).to_be_hidden()
    assert faults.evaluate_all("els=>els.every(el=>getComputedStyle(el).boxShadow!=='none')")
    redraw(3)
    root.locator(".still-key").click()
    page.emulate_media(reduced_motion="reduce")
    alert.click()
    expect(root.locator(".rail .reading")).to_have_text("Engineering · Error")
    expect(root.get_by_role("button", name="Activity", exact=True)).to_be_focused()
    root.locator(".route-building").click()
    print("Motion, steady quiet view and direct navigation OK")
    page.evaluate("location.hash='recent'")
    expect(root.locator(".rewind-caption")).to_contain_text("Failed", timeout=30000)
    expect(root).to_have_attribute("data-ready", "yes", timeout=90000)
    expect(faults).to_have_count(0)
    expect(root.locator(".window[data-state=error]").first).to_be_visible()
    redraw(0)
    root.get_by_role("button", name="Summary").click()
    page.keyboard.press("Escape")
    expect(faults).to_have_count(2)
    redraw(3)
    print("Historical errors without live lamps; restored on return")
    # Let the existing poll bring in a successful run with no receipt.
    state["runs"] = [dict(failure, id="two", end=now-1000, result="ok", delivery="not-delivered"), failure]
    expect(alert).to_contain_text("1 waiting", timeout=18000)
    expect(faults).to_have_count(0)
    expect(root.locator("[data-room=engineering]")).to_have_attribute("data-state", "completed")
    redraw(0)
    state.update(time=now-90000, activity=None, runs=[failure])
    expect(alert).to_be_hidden(timeout=18000)
    expect(root.locator("[data-room=engineering]")).to_have_attribute("data-state", "unavailable")
    expect(faults).to_have_count(0)
    redraw(0)
    assert page.evaluate("localStorage['atelier:local:v1']") == saved
    assert not errors, errors
    print("Recovery without receipt, waiting, stale failure and disconnected room OK")


with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
server = subprocess.Popen([shutil.which("node"), "test/fixture-hq.mjs"],
                          env=node_env(PORT=port), stdout=subprocess.PIPE)
try:
    assert server.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--disable-webgl" if flat else "--enable-unsafe-swiftshader"])
        exercise(browser.new_page(reduced_motion="reduce"), "http://127.0.0.1:" + port)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=10)
