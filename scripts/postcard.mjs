// Inspect a received postcard as data. No image library or gateway access.
import { open } from 'node:fs/promises'
import { maxCardBytes, readCard } from '../hq/atelier/postcard.js'

let file
try {
  if (process.argv.length !== 3) throw Error()
  file = await open(process.argv[2], 'r')
  const info = await file.stat()
  if (!info.isFile() || info.size > maxCardBytes || info.size < 80) throw Error()
  const bytes = new Uint8Array(info.size)
  if ((await file.read(bytes)).bytesRead !== bytes.length) throw Error()
  console.log(JSON.stringify(readCard(bytes)))
} catch {
  console.error('Use node scripts/postcard.mjs <original-postcard.png> with an intact Claw World postcard.')
  process.exitCode = 1
} finally {
  await file?.close()
}
