import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogue, crew, furniture, themes } from '../hq/atelier/catalogue.js'
import { readGift, copyRoom } from '../hq/atelier/visual.js'

test('each possible postcard link gives the exact four choices, no links to work', () => {
  let count = 0
  for (const { id: design } of catalogue) for (const theme of themes)
    for (const item of furniture) for (const resident of crew) {
      const fragment = '#gift/' + [design, theme, item, resident].map(encodeURIComponent).join('/')
      const parsed = readGift(fragment)
      assert.deepEqual(parsed, {
        version: 1, kind: 'visual', design, theme, furniture: item, crew: resident,
      })
      assert.deepEqual(copyRoom(parsed).sources, [])
      count++
    }
  assert.equal(count, 3900)
})

test('no partial recipes, free text, alternate escaping or extra fields', () => {
  const gift = '#gift/home/Honey/Reading%20bench/Ant'
  for (const value of [
    null, ['#gift'], '#gift', '#gift/', gift.slice(0, -4), gift + '/', gift + '/gateway',
    gift + '?connect=true', gift + '#attention', gift + '%0A', gift.replace('Ant', 'ant'),
    gift.replace('home', '%68ome'), gift.replace('home', 'local-home'),
    gift.replace('Honey', '%2F'), gift.replace('%20', '%'), gift.replace('%20', '%2520'),
    gift.replace('#gift/', '#other/'), gift.replace('%20', ' '), gift.repeat(50),
  ]) assert.throws(() => readGift(value))
})
