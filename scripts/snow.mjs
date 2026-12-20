import {fileURLToPath} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {workTemplate} from './work-review.mjs'
import {recordings,verifyGit,dayRules,exampleDay,describe} from '../snow-day/evidence.mjs'
import {inspectDay} from '../snow-day/day-check.mjs'
export {recordings as getEvidence}
const text=async p=>(await readFile(p,'utf8')).replaceAll('\r\n','\n')
const read=p=>text('snow-day/'+p)
// Load the actual four fictional browser downloads. The files reconstructed
// from the receipt are the reference for comparison, never the input.
export async function filmedDownloads(){
  const names=['private-day.json','home.ics','work.ics','release-review.md']
  const captured=await Promise.all(names.map(n=>readFile('snow-day/runs/filmed/'+n)))
  const example=exampleDay()
  assert.deepEqual(JSON.parse(captured[0].toString('utf8')),example)
  for(const [i,expected] of inspectDay(example,dayRules).entries()){
    assert.ok(captured[i+1].equals(Buffer.from(expected)),names[i+1]+' differs from the recorded plan')
  }
  return captured.map(bytes=>bytes.toString('base64'))
}
// These three runs were captured in the same browser session as the narrated
// film. The separate lab and live lab keep their own examples and downloads.
export async function filmedComparison(){
  const runs={}
  for(const grant of ['folder','files','minimal']){
    runs[grant]=JSON.parse(await read('runs/film-trials/'+grant+'.json'))
  }
  const report={kind:'claw-world/read-test-1',runs}
  describe(report)
  assert.equal(new Set(Object.values(runs).map(r=>r.linesOfProof[0].split(' ')[0])).size,3)
  return report
}
export async function snowPage({full=false,preview=false,live=false,keysOnly=false,release=null,showroom=null}={}){
  const dataset=recordings()
  if(full&&!live&&!keysOnly)dataset.filmedGrants=await filmedComparison()
  if(release)verifyGit(release)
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
  const hq=(showroom===null?await readFile('screens/Claw-HQ.html'):Buffer.from(showroom)).toString('base64')
  const {outputFiles}=await build({entryPoints:['snow-day/review.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2021'})
  const worker=await build({entryPoints:['snow-day/import-worker.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2021'})
  const calendarWorker=worker.outputFiles[0].text
  const checker={captured:await filmedDownloads(),rules:dayRules,template:await workTemplate()}
  const data=JSON.stringify({...dataset,checker,live,keysOnly,full,film:clip,captions,lab,labCaptions,hq,calendarWorker,release}).replaceAll('<','\\u003c')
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
if(import.meta.main??process.argv[1]===fileURLToPath(import.meta.url)){
  const preview=process.argv.includes('--preview')
  const {spawnSync}=await import('node:child_process')
  const r=spawnSync(process.execPath,['scripts/showroom.mjs'],{stdio:'inherit'})
  assert.equal(r.status,0)
  await mkdir('screens',{recursive:true})
  await writeFile('screens/Claw-World-Snow-Day.html',await snowPage({preview}))
  console.log('Snow Day · single file · screens/Claw-World-Snow-Day.html')
}
