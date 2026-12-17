import assert from 'node:assert/strict'
import test from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { readCard, stamp, cardSize, maxCardBytes } from '../hq/atelier/postcard.js'
import { copyRoom, project } from '../hq/atelier/visual.js'
import { catalogue, room } from '../hq/atelier/catalogue.js'

function chunk(type, payload = '') {
  const data = Buffer.concat([Buffer.from(type), Buffer.from(payload)])
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length - 4)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(data))
  return Buffer.concat([len, data, crc])
}
const header = Buffer.from('89504e470d0a1a0a', 'hex')
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(cardSize, 0)
ihdr.writeUInt32BE(cardSize, 4)
ihdr[8] = 8
ihdr[9] = 2
const pixels = deflateSync(Buffer.alloc((1 + cardSize * 3) * cardSize))
const make = (...fields) => Buffer.concat([header, chunk('IHDR', ihdr), ...fields,
  chunk('IDAT', pixels), chunk('IEND')])
const original = make(chunk('tEXt', 'Owner\0PRIVATE'))
const recipe = project(room('gateway'))
const meta = value => chunk('tEXt', 'Claw World\0' + JSON.stringify(value))

test('each design survives a PNG round trip as an unconnected copy without owner labels or activity', () => {
  for (const { id } of catalogue) {
    const r = room(id, 13)
    r.name = 'PRIVATE'
    r.theme = 'Lagoon'
    r.crew = 'Ant'
    r.furniture = 'Record player'
    r.sources = ['job:PRIVATE']
    const bytes = stamp(original, project(r))
    assert.equal(Buffer.from(bytes).includes('PRIVATE'), false)
    assert.equal(Buffer.from(bytes).includes(r.key), false)
    const decoded = readCard(bytes)
    assert.deepEqual(decoded, project(r))
    const copy = copyRoom(decoded)
    assert.deepEqual(copy.sources, [])
    assert.notEqual(copy.key, r.key)
    assert.equal(copy.floor, 0)
    assert.notEqual(copy.name, 'PRIVATE')
  }
})

test('postcard accepts only one bounded visual recipe and rejects incomplete or corrupt data', () => {
  const valid = make(meta(recipe))
  assert.deepEqual(readCard(valid), recipe)
  const corrupt = Buffer.from(valid)
  corrupt[45] ^= 1
  for (const bytes of [
    original, corrupt, valid.subarray(0, -1), Buffer.concat([valid, header]),
    new Uint8Array(maxCardBytes + 1), new Uint8Array(), make(meta(recipe), meta(recipe)),
    make(meta({ ...recipe, sources: [] })), make(meta({ ...recipe, theme: 'PRIVATE' })),
    make(meta({ ...recipe, crew: ['Claw'] })), make(meta({ ...recipe, kind: 'local' })),
    make(meta({ ...recipe, design: 'local-private' })), make(meta({ ...recipe, name: 'PRIVATE' })),
    make(meta('x'.repeat(513))), make(chunk('tEXt', 'Claw World\0{')),
  ]) assert.throws(() => readCard(bytes))
  assert.throws(() => stamp(original, { ...recipe, label: 'PRIVATE' }))
})
