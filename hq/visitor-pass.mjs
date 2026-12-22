// CW1 is a public illustration recipe, not an identity or a permission.
// Order is part of the format: name changes fastest, card changes slowest.
const fields = Object.entries({
  name: ['Ant', 'Pip', 'Scout', 'Pixel', 'Ember', 'Mochi', 'Otis', 'Sunny'],
  hat: [0, 1, 2, 3],
  color: [0, 1, 2, 3, 4, 5],
  theme: [0, 1, 2, 3, 4],
  city: [0, 1, 2, 3],
  sign: [0, 1, 2],
  star: [false, true],
})
const cards = [null, 0, 1, 2]

function invalid() {
  throw new TypeError('Invalid visitor pass')
}

function index(choices, value) {
  const i = choices.findIndex(choice => Object.is(choice, value))
  if (i < 0) invalid()
  return i
}

// Weighted mod 11 catches single digit errors and swaps. X stands for ten.
function check(digits) {
  let sum = 0
  for (let i = 0; i < digits.length; i++) sum += (i + 1) * Number(digits[i])
  return '0123456789X'[sum % 11]
}

export function encodePass(look, card = null) {
  if (!look || typeof look !== 'object' || Array.isArray(look) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(look)) ||
      Reflect.ownKeys(look).length !== fields.length) invalid()

  let id = index(cards, card)
  for (let i = fields.length - 1; i >= 0; i--) {
    const [key, choices] = fields[i]
    const field = Object.getOwnPropertyDescriptor(look, key)
    if (!field?.enumerable || !Object.hasOwn(field, 'value')) invalid()
    id = id * choices.length + index(choices, field.value)
  }
  const digits = String(id).padStart(5, '0')
  return 'CW1-' + digits + check(digits)
}

export function decodePass(code) {
  if (typeof code !== 'string' || code.length !== 10 || !/^CW1-[0-9]{5}[0-9X]$/.test(code)) invalid()
  const digits = code.slice(4, 9)
  if (check(digits) !== code[9]) invalid()

  let id = Number(digits)
  const look = {}
  for (const [key, choices] of fields) {
    look[key] = choices[id % choices.length]
    id = Math.floor(id / choices.length)
  }
  if (id >= cards.length) invalid() // Unassigned codes must not wrap to invitations.
  return { look, card: cards[id] }
}
