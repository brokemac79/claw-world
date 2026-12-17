// Run in a dedicated empty desk directory. No paths or free text in arguments.
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, writeFileSync } from 'node:fs'
import { inspectRelay, writeLetter } from '../hq/relay/notice.js'

const names = ['london-1.json', 'tokyo-1.json', 'london-2.json', 'tokyo-2.json']

function load(name) {
  const stat = lstatSync(name, { throwIfNoEntry: false })
  if (!stat) return null
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 512) throw Error()
  const fd = openSync(name, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const file = fstatSync(fd)
    if (file.dev !== stat.dev || file.ino !== stat.ino || !file.isFile() || file.nlink !== 1) throw Error()
    const bytes = Buffer.alloc(513)
    const n = readSync(fd, bytes)
    if (n !== stat.size) throw Error()
    return bytes.toString('utf8', 0, n)
  } finally { closeSync(fd) }
}

try {
  const args = process.argv.slice(2)
  const [action, choice, expected] = args
  const files = []
  for (const [i, name] of names.entries()) {
    const raw = load(name)
    if (raw === null) continue
    if (files.length !== i) throw Error()
    files.push(raw)
  }
  if (action !== 'show' || args.length !== 1) {
    if (args.length !== (action === 'offer' ? 2 : 3)) throw Error()
    const raw = await writeLetter(files, action, choice, expected)
    writeFileSync(names[files.length], raw, { flag: 'wx', mode: 0o600 })
    files.push(raw)
  }
  console.log(JSON.stringify(await inspectRelay(files)))
} catch {
  console.error('Relay refused. Check the desk files and revision with show. See RELAY.md.')
  process.exitCode = 1
}
