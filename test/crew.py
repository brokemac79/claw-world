"""Renderer regression. Run from the repo root; only the fictional preview is used."""
import os
from pathlib import Path
import shutil
import socket
import subprocess

from isolated import node_env
from playwright.sync_api import sync_playwright

# World serves its own static copy and cannot import from private HQ.
for name in ("crew.js", "life.js"):
    assert (Path("hq/loft") / name).read_bytes() == (Path("world/client/loft") / name).read_bytes()

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}/"
proc = subprocess.Popen([shutil.which("node"), "hq/preview.mjs"], env=node_env(PORT=str(port)),
                        stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport=dict(width=1000, height=650), reduced_motion="reduce")
        page.set_default_timeout(90000)
        errors = []
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url)
        page.locator("#panorama[data-ready=yes]").wait_for()
        print("London ready")
        print(page.evaluate("""async()=>{
          const {T}=await import('/loft/kit.js')
          const canvas=document.querySelector('#panorama .vista:not(.illustrated) canvas')
          const gl=canvas.getContext('webgl2')
          if(!gl||gl.isContextLost())throw Error('WebGL 2 required')
          window.crewFrames=new Map()
          // Only actual rendered scenes, not camera movement or animated scenery.
          const render=T.Scene.prototype.onAfterRender
          T.Scene.prototype.onAfterRender=function(...args){
            render.apply(this,args)
            const root=this.getObjectByName('runner')
            if(!root)return
            const a=crewFrames.get(this.id)||[]
            if(a.length<240)a.push([root.position.x,root.position.z,root.rotation.y,
                                    root.children[0].rotation.z])
            crewFrames.set(this.id,a)
          }
          return gl.getParameter(gl.VERSION)
        }"""))
        quiet = page.locator("#panorama .still-key")
        quiet.click()
        page.locator("#panorama.still").wait_for()
        page.emulate_media(reduced_motion="no-preference")
        page.wait_for_function("""()=>crewFrames.size===17 && [...crewFrames.values()].every(a=>
            a.length>=3 && a.some(r=>r[3]!==a[0][3]))""")
        print("Quiet view: 17 animated scenes")
        page.emulate_media(reduced_motion="reduce")
        quiet.click()
        floor = page.get_by_label("Zoom to Headquarters")
        floor.click()
        page.locator(".vista[data-view=floor]").wait_for()
        page.evaluate("crewFrames.clear()")
        page.emulate_media(reduced_motion="no-preference")
        page.wait_for_function("""()=>crewFrames.size===8 && [...crewFrames.values()].every(a=>
            a.length>=5 && a.some(r=>r[3]!==a[0][3]))""")
        print("Floor:", page.evaluate("""()=>[...crewFrames.values()].map(a=>a.length)"""))
        page.locator('.window[data-room=scheduler]').click()
        page.locator(".vista[data-view=room]").wait_for()
        page.evaluate("crewFrames.clear()")
        page.wait_for_function("""()=>crewFrames.size===1 && [...crewFrames.values()][0].some(
            ([x,z],i,a)=>Math.hypot(x-a[0][0],z-a[0][1])>.24)""")
        print("Scheduler moved in WebGL:", page.evaluate("[...crewFrames.values()][0].length"), "frames")
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_function("matchMedia('(prefers-reduced-motion: reduce)').matches")
        page.evaluate("crewFrames.clear()")
        for w in [1010, 1020, 1030]:
            page.set_viewport_size(dict(width=w, height=650))
            page.wait_for_function("n=>[...crewFrames.values()][0]?.length>=n", arg=(w-1000)//10)
        assert page.evaluate("""()=>new Set([...crewFrames.values()][0].map(r=>r.join())).size===1""")
        print("PASS reduced-motion redraws")
        print(page.evaluate("""async()=>{
          const {T}=await import('/loft/kit.js')
          const {rounds,worker}=await import('/loft/crew.js')
          const {atmosphere}=await import('/loft/life.js')
          const {catalogue}=await import('/atelier/catalogue.js')
          const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
          const scene=new T.Scene()
          const alarm=atmosphere(scene,{id:'maintenance'})
          const lamp=scene.children.find(c=>c.userData.beacon)
          alarm({incident:true},2)
          assert(lamp.visible && lamp.children.every(c=>c.position.length()<1.5),
                 'incident geometry detached from beacon')
          alarm({},3)
          assert(!lamp.visible,'stale alarm')
          const actors=['Claw','Ant','Robot','Minimal'].map(s=>worker(scene,s))
          const tracks=new Set()
          for(const c of catalogue){
            if(c.id==='mailroom')continue // timed independently by the belt
            const walk=rounds(c,0),copy=rounds(c,1)
            const a=actors[c.i%4],b=actors[(c.i+1)%4]
            a.root.scale.setScalar(1.182)
            let last,angle,fastest=0,rest=0,apart=0,points=[]
            for(let i=0;i<600;i++){
              walk(a,i/30,0,false)
              copy(b,i/30,0,false)
              const v=a.root.position,yaw=a.root.rotation.y
              if(last){
                const speed=30*v.distanceTo(last)
                const turn=Math.abs(Math.atan2(Math.sin(yaw-angle),Math.cos(yaw-angle)))
                assert(speed<2 && turn<.15,c.id+' discontinuity')
                fastest=Math.max(fastest,speed)
                if(speed===0 && yaw===angle)rest++
                if(speed>.5){
                  const forward=(v.x-last.x)*Math.sin(yaw)+(v.z-last.z)*Math.cos(yaw)
                  assert(forward*30>.98*speed,c.id+' sliding sideways')
                }
              }
              if(i%10===0)points.push([v.x,v.z])
              apart+=Number(v.distanceTo(b.root.position)>.2)
              if(c.id==='scheduler')assert(v.x < -1.95,'on trolley track')
              if(c.id==='library')assert(v.x < -2.78,'through bookshelf')
              if(c.id==='agents')assert(v.x < -.8,'on lift')
              last=v.clone()
              angle=yaw
            }
            assert(rest>90 && fastest>.7 && apart>60,c.id+' pacing or synchrony')
            const [x,z]=points[0]
            const curved=points.some(([a,b])=>points.some(([u,v])=>
              Math.abs((a-x)*(v-z)-(b-z)*(u-x))>.055))
            assert(curved,c.id+' straight line')
            tracks.add(JSON.stringify(points))
          }
          assert(tracks.size===38,'repeated path')
          return tracks.size+' curved routes, stops, headings, staggering and incident beacon'
        }"""))
        assert not errors, errors
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
