import { encodePass, decodePass } from '../visitor-pass.mjs'
import { btn, ic, mascot, folk, themesLabel, towns } from './data.js'
const first = folk.length
const key = 'cw-town-v1:' + TOWN_PROFILE
export const shared = (p) => p.id >= first && !p.removed
function look(me, star) {
  const { name, hat, color, theme, city, sign } = me
  return { name, hat, color, theme, city, sign, star }
}
function add(code) {
  const { look: p, card } = decodePass(code)
  const old = folk.find((f) => shared(f) && f.code === code)
  if (old) return old
  if (folk.filter(shared).length >= 30) throw Error('full')
  const f = {
    ...p,
    id: folk.length,
    area: 0,
    code,
    card,
    design: encodePass(p),
    state: 'Shared design',
    phrase: 'Welcome to my lobby!',
  }
  folk.push(f)
  return f
}
export function save(s) {
  if (!TOWN_PRIVATE) return
  const active = folk.filter((p) => !p.removed),
    index = (id) => active.indexOf(folk[id])
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        pass: encodePass(look(s.me, s.star)),
        codes: active.slice(first).map((p) => p.code),
        owned: s.owned,
        read: s.read,
        faves: s.faves.map(index).filter((id) => id >= 0),
        sent: s.sent
          .slice(0, 40)
          .map((c) => ({ to: index(c.to), n: c.n }))
          .filter((c) => c.to >= 0),
      }),
    )
  } catch {
    s.unsaved = true
  }
}
export function restore(s) {
  if (!TOWN_PRIVATE) return
  try {
    const raw = localStorage.getItem(key)
    if (!raw || raw.length > 16000) return
    const data = JSON.parse(raw),
      p = decodePass(data.pass).look
    const valid = (id) => Number.isInteger(id) && id >= 0 && id < folk.length
    if (!Array.isArray(data.codes) || data.codes.length > 30) return
    data.codes.forEach((c) => decodePass(c))
    data.codes.forEach(add)
    Object.assign(s.me, p)
    s.city = p.city
    s.star = p.star
    s.owned = p.star || data.owned === true
    s.read = data.read === true
    if (Array.isArray(data.faves)) s.faves = [...new Set(data.faves.filter(valid))]
    if (Array.isArray(data.sent))
      s.sent = data.sent
        .filter((c) => valid(c?.to) && [0, 1, 2].includes(c.n))
        .slice(0, 40)
        .map(({ to, n }) => ({ to, n }))
  } catch {
    s.unsaved = true
  }
}
export const exchangeButtons = () =>
  '<div class="actions">' +
  btn('invite', ic('door') + 'My lobby code', 'mint') +
  btn('redeem', 'Enter code', 'secondary') +
  '</div>'
export function invite(s, modal, card = null) {
  const pass = encodePass(look(s.me, s.star), card)
  modal(
    card === null ? 'Share your lobby' : 'Share this postcard',
    '<div class="passHero">' +
      mascot(s.me, 76) +
      '<div><b>' +
      s.me.name +
      ' HQ</b><small>' +
      towns[s.me.city][0] +
      ' · ' +
      themesLabel[s.me.theme] +
      (s.star ? ' · ★' : '') +
      '</small></div></div><p>Give this code to another owner. They can enter it in Friends to visit a copy of your lobby' +
      (card === null ? '.' : ' and see your greeting.') +
      '</p>' +
      '<input class="visitCode" readonly aria-label="Your code" value="' +
      pass +
      '">' +
      btn('copyPass', 'Copy code', 'mint full') +
      '<small>Includes your chosen name, look, lobby, sign, star, virtual city' +
      (card === null ? '' : ' and greeting') +
      '. No activity or access to your HQ. Anyone can use this code. No identity check.</small>',
    'Share by choice',
  )
}
export function redeem(modal) {
  modal(
    'Visit a friend',
    '<p>Paste a lobby or postcard code. It opens a local copy. Anyone can make a code, so check who sent it.</p>' +
      '<input class="visitCode" id="incoming" placeholder="CW1-…" maxlength="14" aria-label="Visitor code" autocomplete="off" spellcheck="false"><div role="status" id="codeError"></div>' +
      btn('accept', 'Open code', 'mint full'),
    'Friends',
  )
  document.getElementById('incoming').focus()
}
export function accept(s, modal, card) {
  try {
    const code = document.getElementById('incoming').value.trim().toUpperCase()
    const p = add(code)
    save(s)
    modal(
      'From ' + p.name,
      (p.card === null
        ? '<div class="passHero">' + mascot(p, 82) + '<b>' + themesLabel[p.theme] + '</b></div>'
        : card(p.id, -1, p.card)) +
        '<p>Shared copy in ' +
        towns[p.city][0] +
        '. The two newest designs appear on the first street in this city. No notification is sent.</p>' +
        btn('visit:' + p.id, 'Visit ' + p.name + ' HQ', 'mint full'),
      'Postbox · Imported design',
    )
  } catch (e) {
    const err = document.getElementById('codeError')
    if (err)
      err.textContent =
        e.message === 'full'
          ? '30 codes saved. Remove one in Postbox before adding another.'
          : 'Check the ten characters and try again.'
  }
}
export async function copyCode() {
  const field = document.querySelector('.visitCode')
  if (!field) return
  field.select()
  const button = document.querySelector('[data-act="copyPass"]')
  try {
    await navigator.clipboard.writeText(field.value)
    button.textContent = 'Copied'
  } catch {
    button.textContent = 'Select and copy the code above'
  }
}
