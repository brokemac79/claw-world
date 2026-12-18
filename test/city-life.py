"""Offline canvas regression. Run python3 test/city-life.py; captures in screens/city-life/."""
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

client = Path("world/client")
out = Path("screens/city-life")
out.mkdir(parents=True, exist_ok=True)
errors = []


def local(route):
    url = route.request.url
    if url == "http://127.0.0.1/":
        return route.fulfill(content_type="text/html", body="""<!doctype html>
            <title>Fictional street fixture</title><style>body {margin:0}
            @font-face{font-family:Space;src:url(/space.woff2)}</style>
            <canvas aria-label="Fictional neighbourhood"></canvas>""")
    if url == "http://127.0.0.1/space.woff2":
        return route.fulfill(path=client / "space.woff2", content_type="font/woff2")
    for asset in ("city.js", "sim.js", "sky.js", "geo.js", "atlas.js", "lanterns.js", "street-life.js"):
        if url == "http://127.0.0.1/" + asset:
            return route.fulfill(path=client / asset, content_type="text/javascript")
    errors.append(url)
    route.abort()


with sync_playwright() as pw:
    # Use the same rasterizer for both reads. Chromium can change canvas
    # backends on readback, producing pixel differences across an idle scene.
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
                                args=["--disable-accelerated-2d-canvas"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/*", local)
    page.goto("http://127.0.0.1/")
    page.evaluate("""async () => {
      const {neighbourhood} = await import('./city.js')
      const {samples} = await import('./lanterns.js')
      const {places,clamp} = await import('./atlas.js')
      const {profile} = await import('./sim.js')
      profile.event = 1
      const rows = samples(0)
      await document.fonts.load('bold 12px Space')
      const town = places[0].towns[0], block = neighbourhood(town,rows)
      for(let slot=6;slot<9;slot++) rows.push({...rows[0],alias:'Bay '+slot,slot})
      const full = neighbourhood(town,rows)
      const canvas = document.querySelector('canvas'), c = canvas.getContext('2d',{willReadFrequently:true})
      window.frame = ({elapsed=1.6,still=false,festival=false,enabled=true,party=false,
                       view={x:0,y:-42},z=clamp(innerWidth/730,.58,1.38),day=false,
                       effects={},selected=-1,t=0,nine=false}={}) => {
        const city = nine ? full : block
        const w = innerWidth,h = innerHeight
        if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
        rows.forEach((r,i) => r.life = effects[i])
        const pick = city.tiles.find(p => p.resident?.slot===selected)
        const opt = {time:Date.UTC(2026,5,10,day?12:0),quiet:!party,celebrate:party,clean:true}
        if(enabled) opt.life = {festival,still,elapsed}
        const hits = city.draw(c,w,h,t,{...view,k:z/clamp(w/580,.68,1)},null,pick,true,opt)
        return hits.map(({p,x,y,w,h}) => [city.tiles.indexOf(p),x,y,w,h])
      }
      // Hold the old traffic/actors at one instant. Compare freshly rendered pixels,
      // with bounds in street units relative to lot zero, not a platform-specific hash.
      window.delta = (first,second) => {
        const w=innerWidth,h=innerHeight
        const read = () => new Uint32Array(c.getImageData(0,0,w,h).data.buffer)
        const draw = opts => frame({z:1,view:{x:0,y:0},...opts})
        const hits=draw(first),a=read(),after=draw(second),b=read()
        let left=w,right=0,top=h,bottom=0,count=0
        for(let i=0;i<a.length;i++) if(a[i]!==b[i]){
          const x=i%w,y=Math.floor(i/w)
          left=Math.min(left,x);right=Math.max(right,x)
          top=Math.min(top,y);bottom=Math.max(bottom,y);count++
        }
        return {count,left:left-w/2,right:right-w/2,top:top-h*.51,bottom:bottom-h*.51,
                sameHits:JSON.stringify(hits)===JSON.stringify(after)}
      }
    }""")

    def compare(a, b, *, same=False, bounds=None, minimum=20):
        d = page.evaluate("([a,b]) => delta(a,b)", [a, b])
        assert d["sameHits"], d
        assert d["count"] == 0 if same else d["count"] >= minimum, d
        if bounds:
            x, y, right, bottom = bounds
            assert x <= d["left"] <= d["right"] <= right and y <= d["top"] <= d["bottom"] <= bottom, d
        return d

    def capture(name, **config):
        page.evaluate("opts => frame(opts)", config)
        page.screenshot(path=out / (name+".png"))

    van = {"effects": {"0": {"van": True}}}
    crane = {"effects": {"1": {"crane": True}}}
    show = {"effects": {"2": {"fireworks": True}}}
    festival = {"festival": True}
    demo = dict(festival=True, selected=0, effects=van["effects"] | crane["effects"] | show["effects"])
    compare({}, dict(demo, enabled=False, selected=-1), same=True)
    compare({}, {"enabled": False}, same=True)
    compare({}, {"party": True})
    compare({"party": True}, dict(van, party=True, enabled=False), same=True)
    compare(demo, dict(demo, party=True))
    compare(demo, dict(demo, selected=-1), bounds=(-88, -6, 88, 41))
    compare({"selected": 0}, demo, minimum=6000)

    approach = compare({}, dict(van, elapsed=0))
    parked = compare({}, dict(van, elapsed=2.25))
    assert approach["right"] > parked["right"] + 24 and approach["top"] < parked["top"] - 10
    compare(dict(van, elapsed=2.25), dict(van, elapsed=2.35), same=True)
    compare(dict(van, elapsed=2.25), dict(van, elapsed=4), bounds=(-10, -7, 26, 40), minimum=150)
    compare(dict(van, elapsed=4), dict(van, still=True), same=True)
    compare({}, dict(van, elapsed=9.2), same=True)
    compare({}, crane, bounds=(-276, -160, -110, 14), minimum=1000)
    compare(crane, dict(crane, elapsed=5), bounds=(-273, -120, -234, -63))
    compare({}, show, bounds=(119, -224, 283, -99), minimum=300)
    for elapsed in (0.35, 3.9, 6.5):
        compare({}, dict(show, elapsed=elapsed))
    for elapsed in (8, 14.3, 60):
        compare({}, dict(show, elapsed=elapsed), same=True)
    compare({}, dict(show, elapsed=60, still=True))
    compare({}, festival, bounds=(-180, -110, 180, 100), minimum=2500)
    compare(festival, dict(festival, elapsed=3))
    for opts in (van, crane, show, festival, demo):
        compare(dict(opts, still=True, elapsed=0), dict(opts, still=True, elapsed=81), same=True)

    # Include the canal edge, the rear lot behind a spire and reflected approaches.
    lots = [(0, 0), (-224, 0), (224, 0), (0, -110), (0, 110),
            (-224, -110), (224, -110), (224, 110), (-336, -55)]
    for slot, (x, y) in enumerate(lots):
        compare({"nine": True}, dict(nine=True, effects={str(slot): {"van": True}}, still=True),
                bounds=(x-116, y-42, x+116, y+63), minimum=110)
    capture("nine", nine=True, festival=True, still=True, effects={str(i): {"van": True} for i in range(9)})
    for name, w, h in (("desktop", 1280, 720), ("phone", 390, 844)):
        page.set_viewport_size({"width": w, "height": h})
        page.emulate_media(reduced_motion="no-preference")
        capture(name+"-night", **demo, elapsed=1.45)
        capture(name+"-delivery", **demo, elapsed=3.9)
        page.emulate_media(reduced_motion="reduce")
        capture(name+"-still", **demo, still=True, day=True, elapsed=42)
    assert not errors, errors
    print("Street life OK: plots, timing, stills, party, hits and selection.", out)
    browser.close()
