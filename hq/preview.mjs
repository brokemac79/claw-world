import { filmTemplate } from './captions.mjs'
import { exhibition } from './exhibit.mjs'
// Fictional showroom. Only an explicit local launch can enable one fixed agent turn.
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { assets } from './atelier/assets.mjs'
const captions = await filmTemplate()
const files = new Map(Object.keys(assets).map((k) => [k, k === '/atelier' ? '/atelier/index.html' : k]))
// A finite list of public art and simulation modules. No Worker, API or account code.
files.set('/world/client/visits.css', '/../world/client/visits.css')
for (const name of ['atlas', 'geo', 'sim', 'city', 'sky', 'lanterns', 'visits', 'street-life'])
  files.set('/world/client/' + name + '.js', '/../world/client/' + name + '.js')
for (const name of ['launch.js', 'voyage.js', 'globe.js', 'time.js', 'tokyo.js', 'trace.js',
  'voyage.css', 'invite.js', 'invite.css'])
  files.set('/voyage/' + name, '/voyage/' + name)
files.set('/', '/atelier/index.html')
for (const name of ['dm-sans', 'space-grotesk'])
  files.set(
    '/' + name.split('-')[0] + '.woff2',
    '/node_modules/@fontsource-variable/' + name + '/files/' + name + '-latin-wght-normal.woff2',
  )
for (const name of ['three.module.min.js', 'three.core.min.js'])
  files.set('/' + name, '/node_modules/three/build/' + name)
for (const name of 'campus night show metrics kit fittings crew room rooms wings sets props systems life belt retreat operations'.split(
  ' ',
))
  files.set('/loft/' + name + '.js', '/loft/' + name + '.js')
files.set('/loft/mark.svg', '/loft/mark.svg')
const host = process.env.SHOWROOM_HOST || '127.0.0.1',
  port = Number(process.env.PORT || (process.argv.includes('--send-rescue') ? 18820 : 18818))
const origin = 'http://' + host + ':' + port
// Opt-in local rehearsal. No generic file mapping, execution or browser writes.
let trial, project
if (process.argv.includes('--rescue')) {
  const { options } = await import('../scripts/hq-check.mjs')
  const { rescue } = options()
  if (!rescue || host !== '127.0.0.1') throw Error('Rehearsal requires loopback demo setup')
  const { status } = await import('./rescue/project.mjs')
  trial = () => status(rescue)
  project = trial().project
  files.set('/', '/rescue/index.html')
  files.set('/atelier', '/rescue/index.html')
  for (const name of ['view.js', 'snapshot.js', 'view.css'])
    files.set('/rescue/' + name, '/rescue/' + name)
}
if (!trial) {
  files.set('/voyage/desks.css', '/voyage/desks.css')
  for (const name of ['desks.js', 'exchange.js', 'notice.js'])
    files.set('/relay/' + name, '/relay/' + name)
}
const house = process.argv.includes('--open-house') ? exhibition(origin) : null
let bridge, agent
if (process.argv.includes('--send-rescue')) {
  if (process.argv[1] !== fileURLToPath(import.meta.url) || process.argv.length !== 4 ||
      process.argv[2] !== '--send-rescue' || house || trial || host !== '127.0.0.1')
    throw Error('Start separately with node hq/preview.mjs --send-rescue AGENT')
  agent = process.argv[3]
  const { oneTurn } = await import('./rescue/send.mjs')
  bridge = oneTurn(origin, agent)
  files.set('/rescue/direct.js', '/rescue/direct.js')
}
if (house) {
  if (host !== '127.0.0.1') throw Error('Open House requires IPv4 loopback')
  files.set('/open-house', '/atelier/exhibit.html')
  for (const ext of ['js', 'css']) files.set('/atelier/exhibit.' + ext, '/atelier/exhibit.' + ext)
}
createServer(async (req, res) => {
  if (bridge && req.url === '/send-rescue') return bridge.send(req, res)
  if (trial) {
    if (req.method !== 'GET' || req.headers.host !== host + ':' + port)
      return res.writeHead(403).end()
    if (req.url === '/rescue') {
      // Allow navigation from chat to the page, not cross-origin reads of its evidence.
      const site = req.headers['sec-fetch-site']
      if ((req.headers.origin && req.headers.origin !== origin) ||
          (site && !['none', 'same-origin'].includes(site))) return res.writeHead(403).end()
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
      res.setHeader('Content-Type', 'application/json')
      try {
        return res.end(JSON.stringify(trial()))
      } catch {
        return res.writeHead(503).end()
      }
    }
  }
  if (house && req.headers.host === host + ':' + port && req.url === '/exhibit')
    return house.request(req, res)
  if (req.headers.host === host + ':' + port && req.url === '/living-hq.mp4' && req.method === 'GET') {
    const file = new URL('../world/client/living-hq.mp4', import.meta.url)
    const size = await stat(file).then(info => info.size).catch(() => 0)
    if (!size) return res.writeHead(404).end()
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
    const start = range ? Number(range[1]) : 0
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
    if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
    res.writeHead(range ? 206 : 200, {
      'Content-Type': 'video/mp4', 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes',
    })
    const stream = createReadStream(file, { start, end })
    res.once('close', () => stream.destroy())
    stream.on('error', () => res.destroy()).pipe(res)
    return
  }
  const path = files.get(req.url)
  if (!path || req.method !== 'GET' || req.headers.host !== host + ':' + port)
    return res.writeHead(404).end()
  try {
    const raw = await readFile(new URL('.' + path, import.meta.url))
    const type = {
      webp: 'image/webp',
      js: 'text/javascript',
      woff2: 'font/woff2',
      html: 'text/html',
      css: 'text/css',
      svg: 'image/svg+xml',
    }[path.split('.').pop()]
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; connect-src " +
        (house || trial || bridge ? "'self'" : "'none'") +
        "; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    })
    if (type !== 'text/html') return res.end(raw)
    const direct = bridge ? ' data-rescue-agent="' + agent + '"' : ''
    const html = raw.toString().replace('<html', '<html data-demo' + direct)
    if (trial) return res.end(html.replace('data-rescue=""', 'data-rescue="' + project + '"'))
    const world = '<link rel="stylesheet" href="/voyage/voyage.css">' +
      '<link rel="stylesheet" href="/world/client/visits.css">' +
      '<link rel="stylesheet" href="/voyage/invite.css">' +
      '<link rel="stylesheet" href="/voyage/desks.css">' +
      '<script type="module" src="/voyage/launch.js"></script>' +
      (bridge ? '<script type="module" src="/rescue/direct.js"></script>' : '')
    res.end(path === '/atelier/index.html' ? html.replace('</head>', world + '</head>').replace('</body>', () => captions + '</body>') : html)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, host, () => {
  console.log('Fictional showroom ' + origin)
  if (house) console.log(house.ownerLink)
  if (bridge) console.log('One real OpenClaw turn for ' + agent + ' · ' + origin + '/#rescue\n' +
    'Private one-time code (10 minutes, do not share): ' + bridge.code)
})
