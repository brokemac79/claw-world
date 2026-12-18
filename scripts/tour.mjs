// Build the portable tour using only fictional assets. Run from the repository root.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { filmCues } from '../hq/captions.mjs'
import { metrics } from '../world/client/highlights.js'

if (!process.argv.includes('--film')) throw Error('Build the full tour with node scripts/tour.mjs --film')
await import('./showroom.mjs')
const folder = 'screens/Claw-World/'
const prefix = folder + 'Claw-World-'
await mkdir(folder, { recursive: true })
const assets = {
  'Overnight.html': 'screens/Claw-World.html',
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
for (const [file, source] of Object.entries(assets)) await copyFile(source, prefix + file)

const read = path => readFile(path, 'utf8')
let page = await read('docs/tour/start.html')
page = page.replace('TOUR_METRICS', () => JSON.stringify(metrics))
const short = await filmCues('short'), long = await filmCues('long')
page = page.replace('TOUR_CAPTIONS', () => short).replace('LONG_CAPTIONS', () => long)
const mark = await read('hq/loft/mark.svg')
page = page.replace('MARKSVG', () => mark.trim())
const credits = [await read('world/client/credits.txt')]
for (const [slot, name] of [['DMFONT', 'dm-sans'], ['SPFONT', 'space-grotesk']]) {
  const dir = 'hq/node_modules/@fontsource-variable/' + name
  const font = await readFile(dir + '/files/' + name + '-latin-wght-normal.woff2')
  page = page.replace(slot, font.toString('base64'))
  credits.push(await read(dir + '/LICENSE'))
}
const notices = credits.join('\n').replaceAll('-->', '--&gt;')
await writeFile(prefix + 'Start-Here.html', page + '\n<!--' + notices + '-->\n')
await writeFile(folder + 'OPEN FIRST.txt',
  'Extract this entire folder. Open Claw-World-Start-Here.html in a modern browser.\n' +
  'Keep these files together. The tour is fictional and runs offline.\n' +
  'The short film is 48 seconds. Each MP4 has matching English SRT captions.\n')
console.log('Open ' + prefix + 'Start-Here.html')
