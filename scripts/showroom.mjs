// Build once on Node 24; the resulting file runs in a browser without a server.
// The film edition includes the public atlas and fictional neighbours. No server or owner inputs.
import {fileURLToPath} from 'node:url'
import { build } from 'esbuild'
import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { filmTemplate } from '../hq/captions.mjs'
import { catalogue } from '../hq/atelier/catalogue.js'

// Normalize textual inputs before embedding and hashing. Git checkouts may
// have CRLF on one machine and LF on another.
const read = async (path) => (await readFile(path, 'utf8')).replaceAll('\r\n', '\n')
const uri = async (path, type) => 'data:' + type + ';base64,' + (await readFile(path)).toString('base64')
// A verified permission report can supply its own three fictional trials.
// Use an in-memory build so neither artifact replaces an existing showroom.
export async function renderShowroom({withFilm=false, plugins=[]}={}) {
  const art = {}
  for (const path of [
    '/atelier/windows.webp',
    '/atelier/winter.webp',
    ...catalogue.map((c) => '/atelier/thumbs/' + c.id + '.webp'),
  ])
    art[path] = await uri('hq' + path, 'image/webp')
  art['/loft/mark.svg'] = 'data:image/svg+xml;base64,' + Buffer.from(await read('hq/loft/mark.svg')).toString('base64')
  const { outputFiles } = await build({
    stdin: {
      contents: withFilm
        ? "import './hq/atelier/street-keys.js'; import './hq/atelier/app.js'; import './hq/voyage/launch.js';"
        : "import './hq/atelier/snow-day.js'; import './hq/atelier/app.js';",
      resolveDir: resolve('.'),
    },
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    minify: true,
    plugins: [
      ...plugins,
      {
        name: 'local-three',
        setup(b) {
          b.onResolve({ filter: /^\/three\.module\.min\.js$/ }, () => ({
            path: resolve('hq/node_modules/three/build/three.module.min.js'),
          }))
        },
      },
    ],
  })
  const code = 'window.showroomArt=' + JSON.stringify(art) + ';\n' + outputFiles[0].text
  if (/<\/script/i.test(code)) throw Error('Unsafe script delimiter')
  const digest = createHash('sha256').update(code).digest('base64')
  const policy =
    (withFilm ? 'media-src data:; ' : '') +
    "default-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-" +
    digest +
    "'"
  let css = (await read('hq/atelier/style.css')).replaceAll(
    '/atelier/windows.webp',
    art['/atelier/windows.webp'],
  )
  {
    let snow = await read('hq/atelier/snow-day.css')
    for (const name of ['courier', 'verge']) {
      const src = await uri('snow-day/art/' + name + '.webp', 'image/webp')
      snow = snow.replace('snow-' + name + '.webp', src)
    }
    css += '\n' + snow
  }
  const credits = [await read('LICENSE'), await read('hq/node_modules/three/LICENSE')]
  if (withFilm) {
    css += '\n' + await read('hq/atelier/street-keys.css')
    css += '\n' + await read('hq/atelier/street-day.css')
    css += '\n' + await read('hq/atelier/mailroom.css')
    css += '\n' + await read('hq/voyage/invite.css')
    css += '\n' + await read('hq/voyage/voyage.css')
    css += '\n' + await read('hq/voyage/desks.css')
    css += '\n' + await read('world/client/visits.css')
    credits.push(await read('world/client/credits.txt'))
  }
  for (const name of ['space-grotesk', 'dm-sans']) {
    const dir = 'hq/node_modules/@fontsource-variable/' + name
    const font = await uri(dir + '/files/' + name + '-latin-wght-normal.woff2', 'font/woff2')
    css = css.replace('/' + name.split('-')[0] + '.woff2', font)
    credits.push(await read(dir + '/LICENSE'))
  }
  const captions = withFilm ? await filmTemplate() : ''
  const movie = withFilm ? await uri('world/client/living-hq.mp4', 'video/mp4') : ''
  const html = (await read('hq/atelier/index.html'))
    .replace('<html ', '<html data-demo data-offline ')
    .replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
    .replaceAll('/loft/mark.svg', art['/loft/mark.svg'])
    .replace('href="/atelier"', 'href="#panorama"')
    .replace('href="/overview#building"', '')
    .replace('<link rel="stylesheet" href="/atelier/style.css" />', () => '<style>' + css + '</style>')
    .replace('<script type="module" src="/atelier/app.js"></script>', '')
    .replace(
      '</body>',
      () =>
        captions + (movie ? '<template id="packedFilm">' + movie + '</template>' : '') +
        '<template id="licences">' +
        credits.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
        '</template><script>' +
        code +
        '</script></body>',
    )
  if (!html.includes(code) || !html.includes(css) || !html.includes('data-demo data-offline'))
    throw Error('Showroom template changed')
  return html
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const withFilm = process.argv.includes('--film')
  const html = await renderShowroom({withFilm})
  await mkdir('screens', { recursive: true })
  const output = withFilm ? 'screens/Claw-World.html' : 'screens/Claw-HQ.html'
  // A browser may open the previous edition while the next one is building.
  // Replace it in one step so a reader never sees half a script or film.
  const next = output + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(next, html, { flag: 'wx' })
    await rename(next, output)
  } finally {
    await rm(next, { force: true })
  }
  console.log('Standalone fictional showroom: ' + output)
}
