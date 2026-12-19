"""Render the original canvas film at fixed time steps. No screen capture or dropped frames."""
import os, sys, json, base64, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('screens/snow')
out.mkdir(exist_ok=True,parents=True)
folder=Path('snow-day')
ff=os.getenv('FF','ffmpeg')
record=json.loads((folder/'runs/20.json').read_bytes())
assert record['outcome']=='approved' and record['rooms'][0]['checks']['workRead']=='EACCES'
def audio():
    subprocess.run(['node','snow-day/score.mjs',str(out/'sound.pcm')],check=True)
    subprocess.run([ff,'-loglevel','error','-nostdin','-y','-i',str(out/'silent.mp4'),'-f','s16le','-ar','48000','-ac','2','-i',str(out/'sound.pcm'),'-movflags','+faststart','-c:v','libx264','-preset','medium','-threads','4','-g','60','-crf','22','-c:a','aac','-b:a','192k',str(out/'snow.mp4')],check=True)
if '--audio' in sys.argv:
    audio()
    sys.exit(0)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--disable-webgl','--mute-audio','--disable-gpu'])
    p=b.new_page(offline=True,viewport={'width':1600,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script('window.snowReceipt='+json.dumps(record))
    p.goto((folder/'film.html').resolve().as_uri())
    p.evaluate('window.filmReady')
    p.evaluate("""()=>{const c=document.getElementById('film');window.render=i=>{
        drawFrame(i/30);return c.toDataURL('image/png').split(',')[1]}}""")
    sample=[0,3,7,12,17,21,24,30,33,37,41,45,50,54,57,60,64,68,71]
    for t in sample:
        (out/f'frame-{t}.png').write_bytes(base64.b64decode(p.evaluate('render('+str(t*30)+')')))
    assert not errors, errors
    print('Rendered key frames',flush=True)
    if '--sample' not in sys.argv:
        args=[ff,'-loglevel','error','-nostdin','-y','-framerate','30','-f','image2pipe','-c:v','png','-i','-','-an','-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-crf','17','-preset','fast','-g','60','-movflags','+faststart',str(out/'silent.mp4')]
        proc=subprocess.Popen(args,stdin=subprocess.PIPE)
        try:
            for i in range(0,2160,3):
                frames=p.evaluate('i=>[render(i),render(i+1),render(i+2)]',i)
                for f in frames:proc.stdin.write(base64.b64decode(f))
                if i%150==0:print(i,'/ 2160',flush=True)
        finally:
            proc.stdin.close()
            assert proc.wait()==0
    assert not errors,errors
    b.close()
if '--silent' not in sys.argv and '--sample' not in sys.argv:audio()
