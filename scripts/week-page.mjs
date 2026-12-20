import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {verifyGit} from '../snow-day/evidence.mjs'
import {weekStyle} from '../snow-day/week-style.mjs'

const root=new URL('../',import.meta.url)
const read=async path=>(await readFile(new URL(path,root),'utf8')).replaceAll('\r\n','\n')
const asset=name=>readFile(new URL('snow-day/art/'+name,root),'base64')
const hash=text=>"'sha256-"+createHash('sha256').update(text).digest('base64')+"'"
const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;')

async function bundle(entry,define={}){
  const result=await build({absWorkingDir:fileURLToPath(root),entryPoints:['snow-day/'+entry],
    bundle:true,minify:true,write:false,format:'iife',target:'es2021',define})
  return result.outputFiles[0].text
}

// Share the planner itself, not the surrounding dialog, demo or its dataset.
export async function weekPage({practice=false}={}){
  const [panel,style,shell,font,light,worker,records,mit,ofl,mpl]=await Promise.all([
    read('snow-day/panel.html'),read('snow-day/review.css'),read('snow-day/week-page.css'),
    asset('dm-sans.woff2'),asset('lit.webp'),bundle('import-worker.js'),
    Promise.all(['revision','manual','database'].map(async name=>
      verifyGit(JSON.parse(await read('snow-day/runs/review-'+name+'.json'))))),
    read('LICENSE'),read('snow-day/art/OFL.txt'),read('node_modules/ical.js/LICENSE')
  ])
  const blocks=Array.from(style.matchAll(/\/\* week:start \*\/([\s\S]*?)\/\* week:end \*\//g),m=>m[1])
  const view=panel.match(/<!-- week:start -->([\s\S]*?)<!-- week:end -->/)?.[1]
  if(!view||blocks.length!==3)throw Error('Missing shared week markup or styles.')
  const planner=view.replace('id="view-week" hidden','id="view-week"')
    .replace('<h3 id="week-title" tabindex="-1"></h3>', '<h2 id="week-title" tabindex="-1"></h2>')
    .replace(/<div class="my-tools">[\s\S]*?<\/div>/,'')
    .replace('src="art/lit.webp"','src="data:image/webp;base64,'+light+'"')
  const welcome=practice?`<div id="practice-welcome">
    <div class="pickup-art" aria-hidden="true">
      <img src="data:image/webp;base64,${await asset('school.webp')}" alt="">
      <img src="data:image/webp;base64,${await asset('boots.webp')}" alt="">
    </div>
    <div id="practice-play">
      <div class="tiny">Claw World · Offline practice</div>
      <h1>Five pickups, five reviews</h1>
      <p>School finishes at <b>15:45</b>. You need <b>40 minutes</b> to review work each day. Can you fit it all in without missing a pickup?</p>
      <p>Try two fictional calendars. You decide when it’s OK to start early.</p>
    </div>
  </div>`:''
  const css='@font-face{font-family:Snow;src:url(data:font/woff2;base64,'+font+
    ') format("woff2");font-weight:100 1000;font-display:swap}\n'+blocks.join('\n')+shell
  const js=await bundle('week-page.js',{WEEK_PRACTICE:JSON.stringify(practice),WEEK_WORKER:JSON.stringify(worker),WEEK_REVIEWS:JSON.stringify(records)})
  const policy="default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; "+
    "worker-src blob:; img-src data:; font-src data:; style-src "+hash(css)+' '+hash(weekStyle)+"; script-src "+hash(js)
  const notices=[mit,ofl,'ical.js 2.2.1, copyright Philipp Kewisch and contributors. Unmodified source at https://registry.npmjs.org/ical.js/-/ical.js-2.2.1.tgz',mpl]
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${practice?'Practice week':'Plan my week'} · Claw World</title>
<style>${css}</style></head>
<body><main id="casebook">
${welcome}
<header id="week-header">
  <div><div class="tiny">Claw World · Offline</div>
  <h1>${practice?'Five pickups, five reviews':'Plan my week'}</h1>
  <p>${practice?'Practice only. Use fictional files and keep these examples out of your calendar.':
    'Fit a work check around school pickup. Start from today or choose another date.'}</p></div>
</header>
<noscript>Enable JavaScript to plan locally in this file.</noscript>
${planner}
<footer><details><summary>Licences</summary><pre tabindex="0">${escape(notices.join('\n'))}</pre></details></footer>
</main><script>${js}</script></body></html>`
}
