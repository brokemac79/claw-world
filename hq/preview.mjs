import { exhibition } from './exhibit.mjs'
// Standalone fictional showroom. No private API, command runner or path fallthrough.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { assets } from './atelier/assets.mjs'
const files = new Map(Object.keys(assets).map((k) => [k, k === '/atelier' ? '/atelier/index.html' : k]))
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
  port = Number(process.env.PORT || 18818)
const origin = 'http://' + host + ':' + port
const house = process.argv.includes('--open-house') ? exhibition(origin) : null
if (house) {
  if (host !== '127.0.0.1') throw Error('Open House requires IPv4 loopback')
  files.set('/open-house', '/atelier/exhibit.html')
  for (const ext of ['js', 'css']) files.set('/atelier/exhibit.' + ext, '/atelier/exhibit.' + ext)
}
createServer(async (req, res) => {
  if (house && req.headers.host === host + ':' + port && req.url === '/exhibit')
    return house.request(req, res)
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
        (house ? "'self'" : "'none'") +
        "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    })
    res.end(type === 'text/html' ? raw.toString().replace('<html', '<html data-demo') : raw)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, host, () => {
  console.log('Fictional showroom ' + origin)
  if (house) console.log(house.ownerLink)
})
