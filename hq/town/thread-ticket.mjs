import { randomBytes, createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync, lstatSync, unlinkSync } from 'node:fs'
const proof = (boot, code) =>
  createHash('sha256')
    .update(boot + ' ' + code)
    .digest('hex')
function path(boot, root, make) {
  if (!/^[a-f0-9]{32}$/.test(boot)) throw Error()
  const dir = join(root, '.claw-world-threads')
  if (make) mkdirSync(dir, { mode: 0o700, recursive: true })
  const info = lstatSync(dir)
  if (
    !info.isDirectory() ||
    info.isSymbolicLink() ||
    (process.getuid && (info.uid !== process.getuid() || info.mode & 0o077))
  )
    throw Error()
  return join(dir, boot)
}
// A one-use proof bound to this exact running private listener. No gateway credentials here.
export function issue(boot, root = homedir(), now = Date.now()) {
  const code = randomBytes(12).toString('base64url')
  const file = path(boot, root, true)
  try {
    unlinkSync(file)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  writeFileSync(file, JSON.stringify({ hash: proof(boot, code), expires: now + 300000 }), {
    flag: 'wx',
    mode: 0o600,
  })
  return code
}
export function consume(boot, code, root = homedir(), now = Date.now()) {
  try {
    if (typeof code !== 'string' || !/^[\w-]{16}$/.test(code)) return false
    const file = path(boot, root, false)
    const info = lstatSync(file)
    if (!info.isFile() || info.size > 160 || (process.getuid && info.uid !== process.getuid())) return false
    const { expires, hash } = JSON.parse(readFileSync(file, 'utf8'))
    if (
      !Number.isSafeInteger(expires) ||
      expires <= now ||
      expires > now + 300000 ||
      hash !== proof(boot, code)
    )
      return false
    unlinkSync(file)
    return true
  } catch {
    return false
  }
}
