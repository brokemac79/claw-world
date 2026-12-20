// Create a separate presentation. Never open an input report in a browser,
// overwrite it or take scripts or markup from it.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstat, readFile, writeFile, mkdir, mkdtemp} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {readReport, reportPage, reportEvidence} from '../snow-day/report.mjs'
import {renderShowroom} from './showroom.mjs'

const text = async name => (await readFile(new URL('../snow-day/'+name,import.meta.url),'utf8')).replaceAll('\r\n','\n')
export async function auditReplay(html) {
  return renderReplay(readReport(html))
}
async function renderReplay(data) {
  assert.equal(data.kind,'claw-world/openshell-2')
  const runs = {...data.pair, minimal:data.minimal}
  const pending = new Set(Object.keys(runs))
  const hq = await renderShowroom({plugins:[{
    name:'report-trials',
    setup(build) {
      build.onLoad({filter:/[\\/]four-(folder|files|minimal)\.json$/}, ({path}) => {
        const name = path.match(/four-(\w+)\.json$/)[1]
        assert.equal(path,resolve('snow-day/runs/four-'+name+'.json'))
        pending.delete(name)
        return {contents:JSON.stringify(runs[name]),loader:'json'}
      })
    }
  }]})
  assert.equal(pending.size,0)
  const scripts = hq.match(/'sha256-[A-Za-z0-9+/=]+'/g)
  assert.equal(scripts.length,1)
  const js = await text('replay.js')
  const css = await text('replay.css')
  const hash = createHash('sha256').update(js).digest('base64')
  let view = reportPage(data)
  const insert = (from,to) => {
    assert.equal(view.split(from).length,2)
    view = view.replace(from,()=>to)
  }
  insert('script-src ', "frame-src 'self' about:; script-src "+scripts[0]+" 'sha256-"+hash+"' ")
  insert('</style>',css+'</style>')
  insert('Claw World · OpenShell report','Claw World · OpenShell replay')
  insert('<time id="date"></time>',`<time id="date"></time>
  <button id="play-audit" data-replay="folder" aria-haspopup="dialog">▶ Replay these runs in HQ</button>`)
  for (const [id, key, label] of [['wide','folder','folder'],['narrow','files','three files'],['least','minimal','two files']]) {
    const line = '<p id="'+id+'" class="answer"></p>'
    insert(line,line+'<button aria-haspopup="dialog" data-replay="'+key+'">Replay '+label+'</button>')
  }
  insert('<details><summary>Inspect all twelve',`<div id="log-selection" tabindex="-1" hidden>
    <h3>Run shown in HQ</h3>
    <pre id="selected-proof"></pre>
    <button data-replay="" aria-haspopup="dialog">Back to this run</button>
  </div>
  <details><summary>Inspect all twelve`)
  insert('with this HTML file or its JSON export','with the JSON from Save evidence')
  insert('</footer>', '<p>For a complete replay check, use <code>node scripts/replay-audit.mjs --check</code> with this file in the matching source build.</p></footer>')
  insert('</body>',`<dialog id="cinema" aria-label="Recorded OpenShell trials">
  <div id="venue"><strong>HQ replay</strong><b id="audit-scope"></b><time id="audit-time"></time>
  <button id="see-log">Run log</button><button id="close-cinema">Close</button></div>
  <div id="screen"></div>
</dialog>
<script id="stage" type="application/octet-stream">${Buffer.from(hq).toString('base64')}</script>
<script>${js}</script>
</body>`)
  return view
}

async function readView(file,limit) {
  const info = await lstat(file)
  assert.ok(info.isFile() && info.size <= limit*1024*1024)
  const buffer = await readFile(file)
  assert.equal(buffer.length,info.size)
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buffer)
}

async function save(view) {
  const root = resolve('screens')
  await mkdir(root,{recursive:true})
  const out = join(await mkdtemp(join(root,'Replay-')),'Claw-World-OpenShell-Replay.html')
  await writeFile(out,view,{flag:'wx',mode:0o600})
  return out
}

async function checkReplay(file) {
  const html = await readView(file,12)
  const data = reportEvidence(html)
  assert.ok(await renderReplay(data) === html)
  return data
}

// Read both files from disk before handing either to an owner. A valid replay
// of a different run is not evidence for this report.
export async function checkPair(report,replay) {
  const data = await checkReplay(replay)
  assert.ok(reportPage(data) === await readView(report,1))
}

export async function buildPair(report) {
  const replay = await save(await auditReplay(await readView(report,1)))
  await checkPair(report,replay)
  return replay
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv[2] === '--check'
  const pair = process.argv[2] === '--pair'
  try {
    if (pair) {
      assert.equal(process.argv.length,5)
      await checkPair(process.argv[3],process.argv[4])
      console.log('PASS  Report and replay match the same 35 trials and this build. Origin is not authenticated.')
    } else {
      assert.equal(process.argv.length,check?4:3)
      const file = process.argv.at(-1)
      if(check) {
        await checkReplay(file)
        console.log('PASS  All 35 trials and the complete replay match this build. Origin is not authenticated.')
      } else {
        const out = await save(await auditReplay(await readView(file,1)))
        console.log('Rebuilt from three checked OpenClaw trials and 32 writer tests. No new run.')
        console.log(pathToFileURL(out).href)
      }
    }
  } catch {
    console.error(pair?'Pair check failed. Use a report and replay from the same trials and matching source.':check?'Replay check failed. Use a complete replay and the matching source build.':
      'Use a complete, unmodified --audit --live HTML report with this source build. No replay created.')
    process.exitCode = 1
  }
}
