// The Worker package and Wrangler preview use the same static client.
// Only bundle the fictional browser entry and its fixed set of artwork.
// No HQ install, server, local state, film build or pre-existing screens/.
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {cpSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {filmTemplate} from '../hq/captions.mjs'
import {catalogue} from '../hq/atelier/catalogue.js'

export async function worldClient(out){
 const root=resolve('world/client')
 for(const entry of readdirSync(root,{recursive:true,withFileTypes:true})){
  if(entry.isSymbolicLink()||entry.isFile()&&!/^(?:_headers|[a-zA-Z0-9.-]+\.(?:woff2|svg|js|html|css|mp4|txt))$/.test(entry.name))
   throw Error('Unexpected build input: '+entry.name)
 }
 cpSync(root,out,{recursive:true})
 cpSync('connector/beacon.mjs',out+'/beacon.mjs')
 const art={'/loft/mark.svg':'data:image/svg+xml;base64,'+readFileSync(root+'/loft/mark.svg','base64')}
 for(const path of ['/atelier/windows.webp','/atelier/winter.webp',...catalogue.map(c=>'/atelier/thumbs/'+c.id+'.webp')]){
  art[path]='data:image/webp;base64,'+readFileSync('hq'+path,'base64')
 }
 const css=['hq/atelier/style.css','hq/voyage/invite.css','hq/voyage/voyage.css',
  'hq/voyage/desks.css','world/client/visits.css'].map(path=>readFileSync(path,'utf8')).join('\n')
  .replaceAll('/atelier/windows.webp',art['/atelier/windows.webp'])
 // Use the same trip, recorded evidence and captions as the offline edition.
 // Keep the movie lazy and outside the bundle. No owner or agent bridge.
 const movie='<template id="packedFilm">/living-hq.mp4</template>'+await filmTemplate()
 const html=readFileSync('hq/atelier/index.html','utf8')
  .replace('<html ','<html data-demo data-offline ')
  .replace('<head>',`<head><meta http-equiv="Content-Security-Policy" content="connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">`)
  .replace('</body>',()=>movie+'</body>')
  .replace('Claw HQ · Atelier','London sample · Current demo HQ')
  .replace('href="/atelier"','href="#panorama"')
  .replace('href="/overview#building"','')
  .replace('<link rel="stylesheet" href="/atelier/style.css" />',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="/atelier/app.js"></script>','<script defer src="/london-sample.js"></script>')
 if(!html.includes('data-demo data-offline')||!html.includes(css)||!html.includes('/london-sample.js')||html.includes('"/atelier'))
  throw Error('Check the demo template')
 writeFileSync(out+'/london-sample.html',html)
 await build({
  stdin:{contents:"if(window===top)location.replace('/demo');else import('./hq/voyage/launch.js')",resolveDir:resolve('.')},
  bundle:true,platform:'browser',format:'iife',minify:true,outfile:out+'/london-sample.js',
  banner:{js:'window.showroomArt='+JSON.stringify(art)+';'},
  plugins:[{name:'world-three',setup(b){
   b.onResolve({filter:/^\/three\.module\.min\.js$/},()=>({path:resolve(root,'three.module.min.js')}))
  }}]
 })
}

if(import.meta.main??process.argv[1]===fileURLToPath(import.meta.url))await worldClient(resolve('.wrangler/world-client'))
