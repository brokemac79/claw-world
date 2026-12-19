// Wrap the built replay, film and captions for people opening a single file.
// Never include owner data, a server, third-party requests or external links.
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const base = new URL('../screens/Claw-World/',import.meta.url)
const text = file => readFile(new URL(file,base),'utf8')
const embedded = async file => (await readFile(new URL(file,base))).toString('base64')
let html = await text('Claw-World-Safe-Delivery.html')
const film = await embedded('Claw-World-Safe-Delivery.mp4')
const city = await embedded('Claw-World-London.png')
const vtt = 'WEBVTT\n\n' + (await text('Claw-World-Safe-Delivery.srt'))
  .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g,'$1.$2')
assert.match(vtt,/00:01:05\.000/)
function replace(pattern, value) {
  const before=html
  html=html.replace(pattern,()=>value)
  assert.notEqual(html,before,'Missing replay feature: '+pattern)
}
replace("font-src data:;", "font-src data:; media-src data:;")
replace(/<a href="Claw-World-Start-Here.html">[^<]*<\/a>/,'<button class="quick" id="about-open" aria-haspopup="dialog">About the HQ</button>')
replace(/<a href="Claw-World-Safe-Delivery.mp4">[^<]*<\/a>/,'<button class="quick" id="film-open" aria-haspopup="dialog">▶ Watch film · 65s</button>')
replace(/<a href="Claw-World-Overnight.html">[^<]*<\/a>/,'<button class="quick" id="start-again">↻ From start</button>')
replace('</head>',`<style>
.quick{padding:6px 2px;font-size:clamp(13px,3vw,15px)}
#cinema{width:min(1120px,96vw)}
#cinema video{width:100%;max-height:calc(90dvh - 95px);display:block;background:#02070c}
#about-quick img{width:100%;display:block;max-height:36vh;object-fit:cover}
#about-quick p{font-size:16px;line-height:1.5;margin-top:14px}
#about-quick strong{color:var(--text)}
#about-quick button,#cinema button{background:#254159}
</style></head>`)
replace('</body>',`<dialog id="cinema" aria-labelledby="film-name">
<div class="row"><h2 id="film-name">Safe Delivery</h2><button type="button">Close</button></div>
<video controls playsinline preload="metadata" src="data:video/mp4;base64,${film}">
<track kind="captions" label="English" srclang="en" src="data:text/vtt;base64,${Buffer.from(vtt).toString('base64')}">
</video>
</dialog>
<dialog id="about-quick" aria-labelledby="about-name">
<div class="row"><h2 id="about-name">Inside Claw World</h2><button type="button">Close</button></div>
<img src="data:image/png;base64,${city}" alt="The larger 17-room demo HQ at night">
<section><p><strong>Claw World turns your OpenClaw jobs into rooms.</strong> A red light tells you which job needs attention. This short replay follows the report after a failure.</p>
<p><strong>One fictional GitHub account, two HQs.</strong> Select Work or Home to change which inbox can receive the report. Inspect the lock to see what NVIDIA OpenShell allowed the delivery worker to do.</p>
<p>These are recorded local runs with sample files. You can explore the evidence offline. Nothing connects to your accounts, runs an agent or retries a job.</p></section>
</dialog>
<script>
{
  const byId=id=>document.getElementById(id)
  for(const [launcher,dialog] of [['film-open','cinema'],['about-open','about-quick']]){
    const modal=byId(dialog), media=modal.querySelector('video')
    byId(launcher).onclick=()=>{
      playback(false)
      modal.showModal()
      modal.scrollTop=0
      if(media) media.play().catch(()=>{})
    }
    modal.querySelector('button').onclick=()=>modal.close()
    modal.addEventListener('close',()=>media?.pause())
  }
  byId('start-again').onclick=()=>{
    byId('work').click()
    seek(0,!byId('reduce').checked)
    scrollTo(0,0)
  }
}
</script></body>`)
assert.doesNotMatch(html,/<(?:a|link)\s[^>]*href="(?!#)/i)
const target=new URL('../Claw-World-Quicklook.html',base)
await writeFile(target,html)
console.log('Standalone replay and film · '+fileURLToPath(target))
