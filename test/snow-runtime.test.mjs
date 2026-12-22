import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { image } from '../snow-day/run-room.mjs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const root = 'snow-day/runtime/'
const manifest = JSON.parse(read(root + 'package.json'))
const { packages } = JSON.parse(read(root + 'package-lock.json'))

test('the offline agent cannot pull in npm or a bundled copy via another dependency', () => {
  assert.deepEqual(packages[''].dependencies, manifest.dependencies)
  const installer = packages['node_modules/npm']
  assert.deepEqual(installer, { resolved: 'no-installer', link: true })
  const disabled = JSON.parse(read(root + installer.resolved + '/package.json'))
  assert.equal(disabled.private, true)
  assert.deepEqual(disabled.exports, {})
  assert.equal(disabled.bin, undefined)
  assert.equal(disabled.scripts, undefined)
  for (const path of Object.keys(packages)) {
    if (path !== 'node_modules/npm') assert.doesNotMatch(path, /(?:^|\/)node_modules\/npm(?:\/|$)/)
  }
})

test('all copies of the HTML parsers and matcher use the reviewed pins', () => {
  for (const name of ['htmlparser2', 'minimatch', 'parse5']) {
    const versions = Object.entries(packages)
      .filter(([path]) => path.endsWith('node_modules/' + name))
      .map(([, pkg]) => pkg.version)
    assert.deepEqual([...new Set(versions)], [manifest.overrides[name]], name)
  }
  assert.equal(packages['node_modules/domutils'].version, '4.1.2')
  assert.ok(!Object.keys(packages).some(path => path.endsWith('/node_modules/domutils')))
})

test('cached experiments use the revised image and the desk kit includes the local dependency', () => {
  assert.equal(image, 'claw-world-snow:oc-' + manifest.dependencies.openclaw + '-r2')
  const { files } = JSON.parse(read('scripts/desk-files.json'))
  assert.ok(files.includes(root + 'no-installer/package.json'))
  assert.ok(read(root + '.dockerignore').split(/\r?\n/).includes('!no-installer/package.json'))
})
