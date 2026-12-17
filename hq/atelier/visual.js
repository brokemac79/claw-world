import { catalogue, definition, exact, themes, furniture, crew, room } from './catalogue.js'

// This is intentionally NOT the local extension format. No labels, IDs, URLs,
// scripts, arbitrary fields, sources or room instance keys survive projection.
export function visual(x) {
  if (
    !exact(x, ['version', 'kind', 'design', 'theme', 'furniture', 'crew']) ||
    x.version !== 1 ||
    x.kind !== 'visual' ||
    !catalogue.some((d) => d.id === x.design) ||
    !themes.includes(x.theme) ||
    !furniture.includes(x.furniture) ||
    !crew.includes(x.crew)
  )
    throw Error('Invalid visual blueprint')
  return {
    version: 1,
    kind: 'visual',
    design: x.design,
    theme: x.theme,
    furniture: x.furniture,
    crew: x.crew,
  }
}
// The fragment is a compact spelling of the same four public choices.
// Reject ambiguous encodings, arbitrary text and extra fields.
export function readGift(fragment) {
  if (typeof fragment !== 'string' || fragment.length > 128) throw Error('Invalid gift')
  const [prefix, ...fields] = fragment.split('/')
  if (prefix !== '#gift' || fields.length !== 4) throw Error('Invalid gift')
  const [design, theme, furniture, crew] = fields.map(field => {
    const value = decodeURIComponent(field)
    if (encodeURIComponent(value) !== field) throw Error('Invalid gift')
    return value
  })
  return visual({ version: 1, kind: 'visual', design, theme, furniture, crew })
}
export function project(r, extras = []) {
  return visual({
    version: 1,
    kind: 'visual',
    design: definition(r.type, extras)?.design,
    theme: r.theme,
    furniture: r.furniture,
    crew: r.crew,
  })
}
export function copyRoom(x, floor = 0) {
  const { design, theme, furniture, crew } = visual(x)
  return { ...room(design, floor), theme, furniture, crew, sources: [] }
}
