// Both the portable sample and the private /town use this same source.
import { shopEvidence } from './shop-evidence.mjs'
import fs from 'node:fs'
import { controlOrigin } from './thread-card.mjs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url))
const here = fileURLToPath(new URL('.', import.meta.url))
export async function townPage({ live = false, profile = '', recording, mission = false, trials } = {}) {
  if (!/^(?:[0-9a-f]{24})?$/.test(profile)) throw Error('Invalid HQ key')
  const receipt = recording ?? JSON.parse(fs.readFileSync(path.join(root, 'postbox/recording.json'), 'utf8'))
  const { checkReceipt } = await import('../../postbox/receipt.mjs')
  checkReceipt(receipt)
  const { build } = createRequire(path.join(root, 'package.json'))('esbuild')
  const txt = (f) => fs.readFileSync(f, 'utf8').replaceAll('\r', '')
  const src = (f) => txt(path.join(root, f))
  const url = (p, type) =>
    'data:' + type + ';base64,' + fs.readFileSync(path.join(root, p)).toString('base64')
  const files = [
    'engineering',
    'maintenance',
    'research',
    'agents',
    'infrastructure',
    'servers',
    'storage',
    'mailroom',
    'power',
    'weather',
    'satellite',
    'scheduler',
    'studio',
    'comms',
    'library',
    'gateway',
    'home',
    'garden',
    'kitchen',
    'recording',
    'gym',
    'reception',
    'social',
  ]
  const images = Object.fromEntries(
    files.map((id) => [id, url('hq/atelier/thumbs/' + id + '.webp', 'image/webp')]),
  )
  images.shop = Array.from({ length: 5 }, (_, i) => url('hq/town/teddy-' + i + '.webp', 'image/webp'))
  images.plate = url('hq/atelier/winter.webp', 'image/webp')
  images.sheet = url('hq/atelier/windows.webp', 'image/webp')
  images.mark = url('hq/loft/mark.svg', 'image/svg+xml')
  const css = (
    txt(path.join(here, 'design.css')) +
    '\n' +
    txt(path.join(here, 'threads.css')) +
    '\n' +
    txt(path.join(here, 'github.css')) +
    '\n' +
    txt(path.join(here, 'mission.css'))
  )
    .replace('DM_FILE', url('world/client/dm.woff2', 'font/woff2'))
    .replace('SPACE_FILE', url('world/client/space.woff2', 'font/woff2'))
  const bundle = await build({
    entryPoints: ['studio.js'],
    absWorkingDir: here,
    define: {
      TOWN_PRIVATE: JSON.stringify(live),
      TOWN_LAUNCH: JSON.stringify(mission && !live),
      TOWN_TEDDY: JSON.stringify(shopEvidence(trials)),
      TOWN_RECEIPT: JSON.stringify(receipt),
      TOWN_PROFILE: JSON.stringify(profile),
      TOWN_CONTROL: JSON.stringify(live ? controlOrigin(process.env.HQ_CONTROL_UI_ORIGIN) : ''),
    },
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    minify: true,
    legalComments: 'none',
    write: false,
    plugins: [
      {
        name: 'local',
        setup(b) {
          b.onResolve({ filter: /^cw\// }, (args) => ({ path: path.join(root, args.path.slice(3)) }))
          b.onResolve({ filter: /^\/three.module.min.js$/ }, () => ({
            path: path.join(root, 'world/client/three.module.min.js'),
          }))
          // Isolate the sample from any saved Claw World profile. Keep both ends of the street in frame.
          b.onLoad({ filter: /[\\/]sim\.js$/ }, (args) => ({
            contents: txt(args.path).replace(
              /const key='claw-world:local-v2'[\s\S]*?export function season/,
              'export function season',
            ),
          }))
          b.onLoad({ filter: /[\\/]city\.js$/ }, (args) => ({
            contents: txt(args.path).replace('[2,0],[-2,1]]', '[1,-2],[-2,1]]'),
          }))
          b.onResolve({ filter: /^art$/ }, () => ({ path: 'images', namespace: 'art' }))
          b.onLoad({ filter: /.*/, namespace: 'art' }, () => ({
            contents: JSON.stringify(images),
            loader: 'json',
          }))
        },
      },
    ],
  })
  const js = bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script')
  const sig = createHash('sha256').update(js).digest('base64')
  const page = txt(path.join(here, 'frame.html'))
    .replace('data-offline', live ? 'data-private' : 'data-offline')
    .replace("connect-src 'none'", live ? "connect-src 'self'" : "connect-src 'none'")
    .replace('HASH', sig)
    .replace('LOGO', images.mark)
    .replace('/*STYLE*/', () => css)
    .replace('/*CODE*/', () => js)
  const html =
    page +
    '\n<!-- ' +
    (src('world/client/credits.txt') + '\n' + src('LICENSE')).replaceAll('--', '—') +
    ' -->'
  return html
}
export async function saveTown(recording, mission = false) {
  const html = await townPage({ recording, mission })
  const out = path.join(root, 'screens', mission ? 'The-Last-Teddy.html' : 'Claw-World.html')
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, html)
  return out
}
