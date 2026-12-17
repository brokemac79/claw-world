// A Claw World postcard is an ordinary square PNG with one public tEXt field.
// The receiver only interprets allowlisted visual choices. It never displays,
// decodes or executes any part of the supplied image.
import { visual } from './visual.js'

export const cardSize = 1200
export const maxCardBytes = 8 * 1024 * 1024
const header = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)
const keyword = 'Claw World\0'
const encode = value => new TextEncoder().encode(value)
const text = new TextDecoder('utf-8', { fatal: true })
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let n = value
  for (let i = 0; i < 8; ++i) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
  return n >>> 0
})
function crc(bytes) {
  let value = 0xffffffff
  for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 255]
  return (value ^ 0xffffffff) >>> 0
}
function check(ok) {
  if (!ok) throw Error('Invalid postcard')
}
function chunk(type, data) {
  const bytes = new Uint8Array(12 + data.length)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, data.length)
  bytes.set(encode(type), 4)
  bytes.set(data, 8)
  view.setUint32(bytes.length - 4, crc(bytes.subarray(4, -4)))
  return bytes
}
function *chunks(bytes) {
  check(bytes instanceof Uint8Array && bytes.length <= maxCardBytes)
  check(header.every((b, i) => bytes[i] === b))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  let count = 0, image = 0
  for (let offset = 8; offset <= bytes.length - 12;) {
    const n = view.getUint32(offset)
    const end = offset + n + 12
    check(end <= bytes.length && ++count <= 2048)
    const type = text.decode(bytes.subarray(offset + 4, offset + 8))
    check(/^[a-zA-Z]{4}$/.test(type))
    check(view.getUint32(end - 4) === crc(bytes.subarray(offset + 4, end - 4)))
    if (count === 1) {
      check(type === 'IHDR' && n === 13)
      check(view.getUint32(offset + 8) === cardSize && view.getUint32(offset + 12) === cardSize)
      check(bytes[offset + 16] === 8 && [2, 6].includes(bytes[offset + 17]))
    } else check(type !== 'IHDR')
    if (type === 'IDAT') image += n
    yield { type, data: bytes.subarray(offset + 8, end - 4), full: bytes.subarray(offset, end) }
    if (type === 'IEND') {
      check(n === 0 && end === bytes.length && image > 0)
      return
    }
    offset = end
  }
  throw Error('Missing end of image')
}

// Only call this with a newly rendered canvas. Never repackage an imported image.
export function stamp(bytes, choices) {
  const data = encode(keyword + JSON.stringify(visual(choices)))
  const parts = [header]
  for (const { type, full } of chunks(bytes)) {
    if (type === 'IHDR') parts.push(full, chunk('tEXt', data))
    if (type === 'IDAT' || type === 'IEND') parts.push(full)
  }
  const result = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  check(result.length <= maxCardBytes)
  let offset = 0
  for (const p of parts) { result.set(p, offset); offset += p.length }
  return result
}

export function readCard(bytes) {
  let choices
  for (const { type, data } of chunks(bytes)) {
    if (type !== 'tEXt' || data.length < keyword.length) continue
    if (!encode(keyword).every((b, i) => data[i] === b)) continue
    check(!choices && data.length < 512)
    const payload = text.decode(data.subarray(keyword.length))
    choices = visual(JSON.parse(payload))
    check(JSON.stringify(choices) === payload)
  }
  check(choices)
  return choices
}
