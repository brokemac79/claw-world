// A single-file offline edition with an invented street. No private data or external requests.
import { readFile, writeFile, mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
const read = (path) => readFile(path, 'utf8')
const embed = async (path, type) => 'data:' + type + ';base64,' + (await readFile(path)).toString('base64')
export async function livingPage({ tour = false } = {}) {
  const code = await build({
    entryPoints: ['hq/atelier/living.js'],
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    minify: true,
    legalComments: 'none',
  })
  const script = code.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  const css = (await read('hq/atelier/living.css'))
    .replace('/dm.woff2', await embed('world/client/dm.woff2', 'font/woff2'))
    .replace('/space.woff2', await embed('world/client/space.woff2', 'font/woff2'))
  const credits = ((await read('world/client/credits.txt')) + '\n' + (await read('LICENSE'))).replaceAll(
    '--',
    '—',
  )
  const mark = await embed('hq/loft/mark.svg', 'image/svg+xml')
  return (await read('hq/atelier/living.html'))
    .replace('<html ', tour ? '<html data-sample data-tour ' : '<html data-sample ')
    .replace(
      '<head>',
      `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">`,
    )
    .replaceAll('/loft/mark.svg', mark)
    .replace(/<link[^>]*living\.css[^>]*>/, () => '<style>' + css + '</style>')
    .replace(
      /<script[^>]*living\.js[^>]*><\/script>/,
      () => '<script>' + script + '</script>\n<!--' + credits + '-->',
    )
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const file = join(await mkdtemp(join(tmpdir(), 'Claw-Street-')), 'Claw-World-Living-Street.html')
  await writeFile(file, await livingPage())
  console.log(pathToFileURL(file).href)
}
