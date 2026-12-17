// Compose a showroom preview link offline. Only the browser renders the gift.
import { catalogue, themes, furniture, crew } from '../hq/atelier/catalogue.js'
import { visual } from '../hq/atelier/visual.js'

function gift(args) {
  if (args.length === 1 && args[0] === '--list') {
    const designs = catalogue.map(({ id, name, about }) => ({ id, name, about }))
    return { designs, themes, furniture, crew }
  }
  if (args.length !== 4) throw Error()
  const [design, theme, item, resident] = args
  const choices = visual({ version: 1, kind: 'visual', design, theme, furniture: item, crew: resident })
  const port = process.env.PORT ?? '18818'
  if (!/^[1-9][0-9]{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) throw Error()
  const fragment = '#gift/' + args.map(encodeURIComponent).join('/')
  return { visual: choices, fragment, preview: 'http://127.0.0.1:' + port + '/atelier' + fragment }
}

try {
  console.log(JSON.stringify(gift(process.argv.slice(2))))
} catch {
  console.error('Use node scripts/gift.mjs --list or supply design, theme, furniture and crew. Showroom PORT must be 1024–65535.')
  process.exitCode = 1
}
