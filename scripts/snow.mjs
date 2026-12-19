import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {checkReceipt} from '../snow-day/shift.mjs'
import {verifySweep,keyPolicy} from '../snow-day/keys.mjs'
import {renderPolicy} from '../snow-day/policy.mjs'
import {calendarFor,scenario} from '../snow-day/cases.mjs'
import {verifyReview} from '../snow-day/release.mjs'
import {checkComparison} from '../snow-day/compare.mjs'
const text=async p=>(await readFile(p,'utf8')).replaceAll('\r\n','\n')
const read=p=>text('snow-day/'+p)
const digest=s=>createHash('sha256').update(s).digest('hex')
export async function getEvidence(){
  const policy=await read('landlock.yaml')
  const runs={}
  for(const key of ['10','20','30','20-conflict','20-decline']){
    const r=JSON.parse(await read('runs/'+key+'.json'))
    assert.equal(r.walk,parseInt(key))
    assert.equal(r.outcome,key.endsWith('conflict')?'clarify':key.endsWith('decline')?'declined':'approved')
    checkReceipt(r)
    for(const room of r.rooms) assert.equal(room.policy,digest(renderPolicy(policy,room.role)))
    runs[key]=r
  }
  const sweep=JSON.parse(await read('runs/sweep.json'))
  verifySweep(sweep)
  for(const row of sweep){
    assert.equal(row.policy,digest(keyPolicy(policy,row.mask)))
    if(row.result==='written')assert.equal(row.sha256,digest(calendarFor('work',scenario(20))))
  }
  assert.equal(sweep[3].policy,runs[20].rooms[3].policy)
  const comparison={}
  for(const scope of ['files','folder']){
    comparison[scope]=checkComparison(scope,JSON.parse(await read('runs/four-'+scope+'.json')))
  }
  return {runs,sweep,comparison}
}
export async function snowPage({full=false,preview=false,live=false,keysOnly=false,release=null}={}){
  const dataset=await getEvidence()
  const reviews=[]
  for(const name of ['revision','manual','database']){
    const r=JSON.parse(await read('runs/review-'+name+'.json'))
    assert.deepEqual({...verifyReview(r.counts,r.evidence),evidence:r.evidence},r)
    reviews.push(r)
  }
  if(release)assert.deepEqual({...verifyReview(release.counts,release.evidence),evidence:release.evidence},release)
  let html=await read('scene.html')
  const style=await read('review.css'),panel=await read('panel.html')
  // The tour already includes both films. The single-file edition can travel
  // alone. Local servers stream the same two public clips on demand.
  const siblings=full||live||keysOnly
  const movie=async (name,path)=>preview?'':siblings?'Claw-World-'+name+'.mp4':
    'data:video/mp4;base64,'+(await readFile('snow-day/'+path+'.mp4')).toString('base64')
  const clip=await movie('Snow-Day','snow'),lab=await movie('OpenShell','lab')
  const subtitles=async name=>preview?'':'data:text/vtt;base64,'+Buffer.from('WEBVTT\n\n'+(await read(name+'.srt')).replace(/(\d\d:\d\d:\d\d),(\d{3})/g,'$1.$2')).toString('base64')
  const captions=await subtitles('film'),labCaptions=await subtitles('lab')
  const hq=full?'':(await readFile('screens/Claw-HQ.html')).toString('base64')
  const {outputFiles}=await build({entryPoints:['snow-day/review.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2021'})
  const worker=await build({entryPoints:['snow-day/import-worker.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2021'})
  const calendarWorker=worker.outputFiles[0].text
  const data=JSON.stringify({...dataset,live,keysOnly,full,film:clip,captions,lab,labCaptions,hq,calendarWorker,reviews,release}).replaceAll('<','\\u003c')
  const js='const SNOW_ASSETS='+data+';\n'+outputFiles[0].text
  html=html.replace('</head>',()=>'<style>'+style+'</style></head>')
    .replace('<script>',()=>panel+'\n<script>window.snowIntegrated=true;\n')
    .replace('</body>',()=>'<script>'+js+'</script></body>')
  const assets=new Set(Array.from(html.matchAll(/"art\/([a-z-]+\.(?:webp|woff2))"/g),m=>m[1]))
  for(const f of assets) {
    const base64=(await readFile(f==='security.webp'?'safe-delivery/desk.webp':'snow-day/art/'+f)).toString('base64')
    html=html.replaceAll('"art/'+f+'"',()=>'"data:'+(f.endsWith('.woff2')?'font/woff2':'image/webp')+';base64,'+base64+'"')
  }
  const verify=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'")
  assert.equal(verify.length,2)
  if(hq)verify.push(...Buffer.from(hq,'base64').toString().match(/'sha256-[A-Za-z0-9+/=]+'/g))
  const media=siblings?"data: 'self'":"data:"
  const csp="default-src 'none'; base-uri 'none'; form-action 'none'; worker-src blob:; connect-src "+((live||keysOnly)?"'self'":"'none'")+"; img-src data:; font-src data:; media-src "+media+"; frame-src 'self' about:; style-src 'unsafe-inline'; script-src "+verify.join(' ')
  html=html.replace('<head>',()=>'<head><meta http-equiv="Content-Security-Policy" content="'+csp+'">')
  assert.ok(!html.includes('src="art/'))
  const notices=[await read('art/OFL.txt'),'ical.js 2.2.1, copyright Philipp Kewisch and contributors. Unmodified source at https://registry.npmjs.org/ical.js/-/ical.js-2.2.1.tgz',await text('node_modules/ical.js/LICENSE')]
  return html+'\n<!--'+notices.join('\n').replaceAll('-->','--&gt;')+'-->\n'
}
if(import.meta.main){
  const preview=process.argv.includes('--preview')
  const {spawnSync}=await import('node:child_process')
  const r=spawnSync(process.execPath,['scripts/showroom.mjs'],{stdio:'inherit'})
  assert.equal(r.status,0)
  await mkdir('screens',{recursive:true})
  await writeFile('screens/Claw-World-Snow-Day.html',await snowPage({preview}))
  console.log('Snow Day · single file · screens/Claw-World-Snow-Day.html')
}
