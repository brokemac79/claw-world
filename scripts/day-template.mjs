import {readFile} from 'node:fs/promises'
import {workTemplate} from './work-review.mjs'

// The private kit ships the same two templates precompiled. No calendars,
// revisions, times, credentials or model results are present at build time.
export const packed=false
export async function dayTemplate(draft){
  const {build}=await import('esbuild')
  const bundle=async (name,define={})=>(await build({entryPoints:['snow-day/'+name+'.js'],define,
    format:'iife',target:'es2021',minify:true,write:false,bundle:true})).outputFiles[0].text
  const worker=await bundle('import-worker')
  const script=await bundle(draft?'draft-api':'today-api',{
    DAY_WORKER:JSON.stringify(worker),WORK_REVIEW:JSON.stringify(await workTemplate())
  })
  let html=(await readFile('snow-day/today.html','utf8')).replaceAll('\r\n','\n')
    .replace('<!--DAY_API-->',()=>'<script>'+script+'</script>')
  if(draft){
    const part=async ext=>(await readFile('snow-day/walk.'+ext,'utf8')).replaceAll('\r\n','\n')
    html=html.replace('</style>',await part('css')+'</style>')
      .replace('<!--WALK_DIALOG-->',await part('html'))
      .replace('<!--WALK_BUTTON-->','<button id="compare-walk" aria-haspopup="dialog">Try a different walk →</button>')
  }
  for(const f of new Set(Array.from(html.matchAll(/"art\/([a-z-]+\.(?:webp|woff2))"/g),m=>m[1]))){
    const data=await readFile('snow-day/art/'+f)
    const uri='"data:'+(f.endsWith('.woff2')?'font/woff2':'image/webp')+';base64,'+data.toString('base64')+'"'
    html=html.replaceAll('"art/'+f+'"',()=>uri)
  }
  const notices=[await readFile('snow-day/art/OFL.txt','utf8'),
    'ical.js 2.2.1, copyright Philipp Kewisch and contributors. Unmodified source at https://registry.npmjs.org/ical.js/-/ical.js-2.2.1.tgz',
    await readFile('node_modules/ical.js/LICENSE','utf8')]
  return html+'\n<!--'+notices.join('\n').replaceAll('\r\n','\n').replaceAll('-->','--&gt;')+'-->\n'
}
