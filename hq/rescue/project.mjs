// One private, randomly named temp project. Only the terminal writes. No
// project file is ever imported, executed, followed as a link or served.
import {
  mkdirSync,
  lstatSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  rmdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { verify } from './check.mjs'

const source = {
  title: 'Claw Desk 1.8',
  changes: '変更点: Calendar sync',
  rollback: 'Rollback: 1.7',
}
const ticket =
  'Tokyo desk (TYO) needs title, changes and rollback in that order, one line each, UTF-8 with final LF.'
const original = { sections: 'title,changes', desk: 'TYO' }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const requireThat = (ok) => {
  if (!ok) throw Error('Invalid rehearsal')
}
const pack = (m) =>
  Buffer.from(
    m.sections
      .split(',')
      .map((k) => source[k])
      .join('\n') + '\n',
  )
const saved = 'release.json'
const bundle = (n) => 'build-' + n + '.txt'
const inbox = (n) => 'tokyo-' + n + '.txt'
const write = (dir, name, bytes) =>
  writeFileSync(join(dir, name), bytes, { flag: 'wx', mode: 0o600 })

export function tag(id) {
  requireThat(typeof id === 'string' && /^[a-f0-9]{32}$/.test(id))
  return createHash('sha256').update(id).digest('hex').slice(0, 16)
}
function folder(id) {
  tag(id)
  return join(tmpdir(), 'claw-rehearsal-' + id)
}
function safe(stat) {
  return (
    !stat.isSymbolicLink() &&
    (process.platform === 'win32' || (stat.uid === process.getuid() && !(stat.mode & 0o077)))
  )
}
function read(dir, name) {
  const path = join(dir, name),
    stat = lstatSync(path)
  requireThat(safe(stat) && stat.isFile() && stat.nlink === 1 && stat.size <= 4096)
  return readFileSync(path)
}
function manifest(sections, desk) {
  requireThat(
    typeof sections === 'string' && sections.length <= 32 && ['TYO', 'LON'].includes(desk),
  )
  const keys = sections.split(',')
  requireThat(keys.every((k) => Object.hasOwn(source, k)) && new Set(keys).size === keys.length)
  return { sections, desk }
}

// The check runs against real, newly written bytes. Only a passing bundle
// routed to TYO can enter the local inbox. Readers recheck both files.
function evidence(dir, m, n, create = false) {
  const bytes = pack(m)
  if (create) write(dir, bundle(n), bytes)
  const built = read(dir, bundle(n))
  requireThat(built.equals(bytes))
  let receipt
  if (verify(built).build === 'passed' && m.desk === 'TYO') {
    if (create) write(dir, inbox(n), built)
    receipt = read(dir, inbox(n))
    requireThat(receipt.equals(built))
  }
  return verify(built, receipt)
}

function load(dir, id) {
  requireThat(safe(lstatSync(dir)) && lstatSync(dir).isDirectory())
  const raw = read(dir, saved).toString()
  const { project, draft, checks } = JSON.parse(raw)
  requireThat(
    project === tag(id) &&
      Array.isArray(checks) &&
      checks.length <= 15 &&
      same(checks[0], original),
  )
  const valid = (m) => same(m, manifest(m.sections, m.desk))
  requireThat(
    valid(draft) && checks.every(valid) && raw === JSON.stringify({ project, draft, checks }),
  )
  const results = checks.map((m, n) => evidence(dir, m, n))
  requireThat(!results.slice(0, -1).some((r) => r.tokyo === 'received'))
  const closed = results.at(-1).tokyo === 'received'
  const pending = !same(draft, checks.at(-1))
  requireThat(!closed || !pending)
  const revision = 2 * (checks.length - 1) + Number(pending)
  return { project, draft, checks, results, revision, pending, closed }
}

export function status(id) {
  const { project, results, revision, pending, closed } = load(folder(id), id)
  return {
    project,
    revision,
    pending,
    closed,
    receiptSHA256: closed ? results.at(-1).inboxSHA256 : null,
    results: results.map(({ build, tokyo }) => ({ build, tokyo })),
  }
}

export function create() {
  const id = randomBytes(16).toString('hex'),
    dir = folder(id)
  mkdirSync(dir, { mode: 0o700 })
  evidence(dir, original, 0, true)
  write(dir, saved, JSON.stringify({ project: tag(id), draft: original, checks: [original] }))
  return { case: id, ...status(id) }
}

export function inspect(id) {
  const { project, draft, checks, results, revision, pending, closed } = load(folder(id), id)
  return {
    project,
    ticket,
    source,
    desks: ['TYO', 'LON'],
    revision,
    pending,
    closed,
    manifest: draft,
    lastChecked: checks.at(-1),
    lastOutput: pack(checks.at(-1)).toString(),
    proof: results.at(-1),
  }
}

// A stale command cannot check a newer draft. One writer, atomic publication;
// a torn write or missing proof fails closed rather than authorising success.
export function change(action, id, rev, ...args) {
  const dir = folder(id)
  load(dir, id)
  write(dir, '.busy', '')
  let remove = false
  try {
    const { project, checks, draft, revision, pending, closed, results } = load(dir, id)
    requireThat(String(revision) === rev)
    if (action === 'remove' && !args.length) {
      for (const [n, r] of results.entries()) {
        unlinkSync(join(dir, bundle(n)))
        if (r.tokyo === 'received') unlinkSync(join(dir, inbox(n)))
      }
      unlinkSync(join(dir, saved))
      remove = true
      return { removed: true }
    }
    requireThat(!closed && checks.length < 15)
    let next = draft
    if (action === 'edit' && args.length === 2 && !pending) {
      next = manifest(...args)
      requireThat(!checks.some((m) => same(m, next)))
    } else if (action === 'check' && !args.length && pending) {
      evidence(dir, draft, checks.length, true)
      checks.push(draft)
    } else throw Error('Invalid operation')
    write(dir, '.next', JSON.stringify({ project, draft: next, checks }))
    renameSync(join(dir, '.next'), join(dir, saved))
    return inspect(id)
  } finally {
    unlinkSync(join(dir, '.busy'))
    if (remove) rmdirSync(dir)
  }
}
