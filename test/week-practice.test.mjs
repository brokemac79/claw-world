import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { exampleWeek, practiceBrief } from '../scripts/week-practice.mjs'
import { readRoutine } from '../snow-day/routine.mjs'
import { workIndex } from '../snow-day/week-set.mjs'

test('practice kit uses a new local Monday and imports as one routine and two named calendars', async () => {
  for (const day of [new Date(2026, 11, 28), new Date(2027, 0, 3, 23, 59)]) {
    const { dates, inputs } = exampleWeek(day)
    assert.deepEqual(dates, ['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08'])
    const file = new File([inputs['Practice-routine.json']], 'test.json')
    assert.deepEqual(await readRoutine(file), {
      version: 1, earliest: 780, deadline: 900, walk: 15, buffer: 5, length: 40, monToFri: Array(5).fill(945),
    })
    const names = Object.keys(inputs).filter(name => name.endsWith('.ics')).sort()
    assert.equal(workIndex(names), 1)
    const starts = name => [...inputs[name].matchAll(/^DTSTART:(.+)$/gm)].map(match => match[1])
    assert.deepEqual(starts(names[0]), ['20270107T132500', '20270106T131000'])
    assert.deepEqual(starts(names[1]), ['20270105T133000', '20270106T130000'])
    for (const name of names) {
      assert.equal(inputs[name].match(/SUMMARY:Fictional/g).length, 2)
      assert.doesNotMatch(inputs[name], /(?:DTSTART|DTEND):\d+T\d+Z/)
    }
  }
})

test('practice brief includes each URL on its own line, preserving encoded spaces', () => {
  const folder = 'file:///temp/Local%20example'
  const week = folder + '/Claw-World-Week.html'
  const guide = folder + '/OPEN%20FIRST.txt'
  const first = 'Choose Try next week.'
  const text = practiceBrief({ week, guide, folder, first, other: 'unrelated' })
  assert.deepEqual(text.split('\n').filter(line => line.startsWith('file:')), [week, guide, folder])
  assert.ok(text.includes(first))
  assert.doesNotMatch(text, /undefined|unrelated|OPEN FIRST/)
})

test('practice command rejects personal arguments before building or installing anything', () => {
  const result = spawnSync(process.execPath, ['scripts/week-practice.mjs', 'private-meeting.ics'],
    { encoding:'utf8', windowsHide:true, env:{SystemRoot:process.env.SystemRoot}, timeout:10000 })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /only --brief/)
  assert.doesNotMatch(result.stderr, /private-meeting/)
})
