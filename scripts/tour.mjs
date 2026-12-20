// Build the portable tour using only fictional assets. Run from the repository root.
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { livingPage } from './living.mjs'
import { renderShowroom } from './showroom.mjs'
import { tourDay, filmStory } from './tour-day.mjs'
import { snowPage, filmedComparison } from './snow.mjs'
import { dayRules, recordings } from '../snow-day/evidence.mjs'
import { filmCues } from '../hq/captions.mjs'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

if (!process.argv.includes('--film')) throw Error('Build the full tour with node scripts/tour.mjs --film')
const web = process.argv.includes('--web')
const fresh = process.argv.includes('--fresh')
if (fresh && web) throw Error('Choose a fresh offline tour or a static demo.')
// The one-command tour builds both renderers in memory. A second build cannot
// replace an open tour or pick up another build's partially written files.
if (!fresh) {
  execFileSync(process.execPath, ['scripts/showroom.mjs'], {stdio:'inherit',windowsHide:true})
  execFileSync(process.execPath, ['scripts/showroom.mjs', '--film'], {stdio:'inherit',windowsHide:true})
}
if (process.argv.includes('--small-video') && !web) throw Error('Use --small-video only with --web')
// Never sweep the user's screens directory into a site. A web build only
// writes the named fictional tour outputs into a new, empty directory.
const folder = fresh ? (await mkdtemp(resolve(tmpdir(), 'Claw-World-Tour-'))) + '/' :
  web ? (await mkdtemp('screens/Claw-World-Site-')) + '/' : 'screens/Claw-World/'
const prefix = folder + 'Claw-World-'
await mkdir(folder, { recursive: true })
const assets = {
  'Demo.mp4': 'docs/tour/snow-day-demo.mp4',
  'Demo.srt': 'docs/tour/snow-day-demo.srt',
  'OpenShell.mp4': 'snow-day/lab.mp4',
  'OpenShell.srt': 'snow-day/lab.srt',
  'Snow-Day.mp4': 'snow-day/snow.mp4',
  'Snow-Day.srt': 'snow-day/film.srt',
  'Safe-Delivery.mp4': 'safe-delivery/handover.mp4',
  'Safe-Delivery.srt': 'safe-delivery/handover.srt',
  'Overnight.mp4': 'world/client/living-hq.mp4',
  'Overnight.srt': 'docs/tour/long.srt',
  'Press-Rewind.mp4': 'docs/tour/room-by-room.mp4',
  'Press-Rewind.srt': 'docs/tour/short.srt',
  'London.png': 'docs/tour/london.png',
  'Recent.png': 'docs/tour/recent.png',
  'Tokyo.png': 'docs/tour/tokyo.png',
  'London-Plan.png': 'docs/tour/plan.png',
  'Winter-Cabin.png': 'docs/v9/winter-cabin.png',
}
for (const [file, source] of Object.entries(assets)) {
  if (web && file === 'Press-Rewind.mp4' && process.argv.includes('--small-video')) {
    // Optional smaller copy of the older 48-second room tour. Do not
    // transcode the challenge video or change the local master.
    execFileSync(process.env.FFMPEG || 'ffmpeg', [
      '-nostdin','-hide_banner','-loglevel','error','-i',source,
      '-map','0:v:0','-map','0:a:0','-map_metadata','-1','-c:v','libx264',
      '-threads','4','-preset','medium','-crf','24','-pix_fmt','yuvj420p',
      '-c:a','copy','-movflags','+faststart',prefix + file,
    ], {stdio:'inherit',windowsHide:true})
  } else await copyFile(source, prefix + file)
}

const read = async path => (await readFile(path, 'utf8')).replaceAll('\r\n','\n')
// Only the complete tour ships with a sibling home page.
const standalone = fresh ? await renderShowroom({withFilm:true}) : await read('screens/Claw-World.html')
let tour = standalone.replace('<html data-demo data-offline ', '<html data-demo data-offline data-tour ')
if (tour === standalone) throw Error('Missing tour entry point')
// Only the complete tour has a sibling copy of the film. Keep the portable
// Claw-World.html intact. Avoid downloading a second base64 film to enter HQ.
const film = '<template id="packedFilm">data:video/mp4;base64,'
const from = tour.indexOf(film)
const to = tour.indexOf('</template>',from)
if (from < 0 || to < from || !tour.includes('media-src data:;')) throw Error('Check the embedded film')
tour = (tour.slice(0,from) + '<template id="packedFilm">Claw-World-Overnight.mp4' + tour.slice(to))
  .replace('media-src data:;', "media-src data: 'self' file:;")
const grants = JSON.stringify(await filmedComparison()).replaceAll('<', '\\u003c')
const story = JSON.stringify(filmStory()).replaceAll('<', '\\u003c')
const writerTrials = JSON.stringify(recordings().sweep).replaceAll('<', '\\u003c')
const ownRules = web ? '' : '<template id="offline-day-rules">' + JSON.stringify(dayRules).replaceAll('<', '\\u003c') + '</template>'
tour = tour.replace('<template id="packedFilm">', () =>
  ownRules + '<template id="writer-trials">' + writerTrials + '</template>' +
  '<template id="film-day-data">' + story + '</template>' +
  '<template id="key-grants">' + grants + '</template><template id="packedFilm">')
await writeFile(prefix + 'Overnight.html', tour)
let page = await read('docs/tour/start.html')
if (web) page = page.replace('Offline edition', 'Static demo')
page = page.replace('<!--OFFLINE_REPLAY-->', web ? '' :
  '<p><a class="top" href="Claw-World-Overnight.html#my-day">Replay my four files in HQ →</a></p>')
let proof = await read('safe-delivery/receipt.html')
// The film and the illustrated case use the same frozen receipts.
if (!(await read('safe-delivery/handover.srt')).includes('--> 00:01:05,000'))
  throw Error('Unexpected duration for the Safe Delivery caption track')
const receipts = {}
for (const dest of ['work','home']) {
  const r = JSON.parse(await read('safe-delivery/' + dest + '.json'))
  if (r.plan.hq !== dest || r.sibling !== (dest === 'work' ? 'home' : 'work') ||
      r.agent?.calls < 3 || !Number.isInteger(r.agent?.calls) ||
      !Array.isArray(r.agent.tools) || !r.agent.tools.length || r.agent.tools.some(t=>t!=='read') ||
      r.controlRead !== 'readable' || r.otherRead !== 'EACCES' ||
      r.control !== 'writable' || r.other !== 'EACCES' || r.ticket !== 'EACCES')
    throw Error('Missing recorded delivery checks')
  if (typeof r.text !== 'string' || Buffer.byteLength(r.text) !== r.bytes ||
      createHash('sha256').update(r.text).digest('hex') !== r.sha256)
    throw Error('Recorded handover does not match its receipt: ' + dest)
  receipts[dest] = r
  const art = dest === 'work' ? 'engineering' : 'home'
  proof = proof.replace(dest.toUpperCase()+'ART', (await readFile('hq/atelier/thumbs/'+art+'.webp')).toString('base64'))
}
// The separate Work clarification is optional on older checkouts. Never
// substitute a delivered run or a policy test for a missing agent decision.
const fork = await read('safe-delivery/ambiguous.json').catch(error => {
  if (error.code !== 'ENOENT') throw error
})
if (fork !== undefined) {
  const r = JSON.parse(fork)
  if ('policy' in r || 'evidence' in r || 'text' in r || r?.hq !== 'work' || r.action !== 'clarify' || r.delivered !== false ||
      !r.at || r.agent?.calls !== 3 || !Array.isArray(r.agent.tools) ||
      !r.agent.tools.length || !r.agent.tools.every(tool => tool === 'read'))
    throw Error('Unexpected Work clarification receipt')
  receipts.ambiguous = r
}
// Baked miniatures from loft/crew.js (postmaster at rest and signalling) and
// loft/night.js (London horizon). The offline replay needs no GPU or renderer.
for (const name of ['desk', 'stop', 'sky']) {
  const art = await readFile('safe-delivery/' + name + '.webp')
  proof = proof.replace(name.toUpperCase() + 'ART', art.toString('base64'))
}
proof = proof.replace('SAFE_RECEIPTS', () => JSON.stringify(receipts).replaceAll('<','\\u003c'))
// Reuse the street renderer and the visitor rules, without loading the owner profile.
const { outputFiles } = await build({
  entryPoints: ['docs/tour/visitor.js'], bundle: true, minify: true, write: false,
  plugins: [{
    name: 'drawing-only',
    setup(b) {
      b.onResolve({ filter: /^\.\/(sim|sky|geo)\.js$/ }, args => ({
        path: resolve(args.resolveDir, args.path), sideEffects: false,
      }))
    },
  }],
})
const visitor = outputFiles[0].text
if (/<\/script|localStorage|sessionStorage|fetch\(/i.test(visitor)) throw Error('Unexpected visitor dependency')
page = page.replace('TOUR_VISITOR', () => visitor)
const demo = await filmCues('snow-day-demo')
if (JSON.parse(demo).at(-1)?.end !== 72) throw Error('Check the Snow Day demo captions')
page = page.replace('DEMO_CAPTIONS', () => demo)
const short = await filmCues('short'), long = await filmCues('long')
page = page.replace('TOUR_CAPTIONS', () => short).replace('LONG_CAPTIONS', () => long)
const mark = await read('hq/loft/mark.svg')
// Firefox asks for /favicon.ico otherwise. The tour may live in any
// subdirectory, and the planner deliberately allows only embedded images.
function withIcon(html) {
  if (!html.includes('<title>')) throw Error('Check tour page title')
  const image = 'data:image/svg+xml;base64,' + Buffer.from(mark).toString('base64')
  return html.replace('<title>', '<link rel="icon" href="' + image + '">\n<title>')
}
proof = proof.replace('MARKSVG', () => mark.trim())
page = page.replace('MARKSVG', () => mark.trim())
const credits = [await read('world/client/credits.txt')]
for (const [slot, name] of [['DMFONT', 'dm-sans'], ['SPFONT', 'space-grotesk']]) {
  const dir = 'hq/node_modules/@fontsource-variable/' + name
  const font = await readFile(dir + '/files/' + name + '-latin-wght-normal.woff2')
  page = page.replace(slot, font.toString('base64'))
  proof = proof.replace(slot, font.toString('base64'))
  credits.push(await read(dir + '/LICENSE'))
}
const notices = credits.join('\n').replaceAll('-->', '--&gt;')
function constrainScripts(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => "'sha256-" + createHash('sha256').update(m[1]).digest('base64') + "'")
  if (!hashes.length || !html.includes("script-src 'unsafe-inline'")) throw Error('Unexpected tour policy')
  return html.replace("script-src 'unsafe-inline'",'script-src ' + hashes.join(' '))
}
await writeFile(prefix + 'Safe-Delivery.html', withIcon(constrainScripts(proof)) + '\n<!--' + notices + '-->\n')
page = page.replace('WINTERART', (await readFile('docs/tour/winter.webp')).toString('base64'))
await writeFile(prefix + 'Snow-Day.html', withIcon(await snowPage({full:true, showroom:fresh ? await renderShowroom() : null})))
await writeFile(prefix + 'Film-Day.html', withIcon(await tourDay()))
await writeFile(prefix + 'Living-Street.html', await livingPage({tour:true}))
await writeFile(prefix + 'Start-Here.html', withIcon(constrainScripts(page)) + '\n<!--' + notices + '-->\n')
if (web) {
  await copyFile(prefix + 'Start-Here.html', folder + 'index.html')
  console.log('Static demo only. Review locally before sharing. No upload performed.\n' + folder + 'index.html')
} else {
  await writeFile(folder + 'OPEN FIRST.txt',
    'Extract this entire folder. Open Claw-World-Start-Here.html in a modern browser.\n' +
    'Keep these files together. The tour is fictional and runs offline.\n' +
    'Open Living street for a day of chats and helpers. Try Just chatting, then Five helpers.\n' +
    'Choose Play Snow Day to try the 14:35 pickup, or scroll to Plan my afternoon for the 72-second film.\n' +
    'Use Plan my afternoon then Try the film’s day to change the walk. No setup needed.\n' +
    'Snow Day and Safe Delivery use recorded runs with fictional data. Each MP4 has matching English SRT captions.\n')
  if (!fresh) console.log('Open ' + prefix + 'Start-Here.html')
  else {
    // Report success only for the complete, closed set. The film recordings
    // and plan were independently checked above, before their HTML was built.
    const pages = ['Start-Here', 'Living-Street', 'Overnight', 'Film-Day', 'Snow-Day', 'Safe-Delivery']
    const expected = [...Object.keys(assets), ...pages.map(n => n + '.html')].map(n => 'Claw-World-' + n)
    expected.push('OPEN FIRST.txt')
    const files = await readdir(folder)
    if (files.length !== expected.length || files.some(n => !expected.includes(n))) throw Error('Incomplete tour directory')
    for (const [name, path] of Object.entries(assets)) {
      if (!(await readFile(prefix + name)).equals(await readFile(path))) throw Error('Incomplete tour file ' + name)
    }
    for (const name of pages) {
      const html = await read(prefix + name + '.html')
      if (!html.includes('</html>') || !html.includes('Content-Security-Policy')) throw Error('Incomplete tour page ' + name)
    }
    console.log(JSON.stringify({
      start: pathToFileURL(prefix + 'Start-Here.html').href,
      first: 'Choose Living street and try Just chatting, then Five helpers. Play Snow Day opens the separate calendar example.',
      files: files.length, mode:'offline', data:'fictional', proof:'recorded',
    }))
  }
}
