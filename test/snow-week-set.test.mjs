import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nextMonday,weekPreview,workIndex} from '../snow-day/week-set.mjs'
import {weekdays,weeklyFit} from '../snow-day/week.mjs'

test('next week means the next local Monday even on Monday or at year end',()=>{
  for(const date of ['2026-12-28','2026-12-31','2027-01-03'])assert.equal(nextMonday(date),'2027-01-04')
  assert.equal(nextMonday('2027-01-04'),'2027-01-11')
})

test('only suggest opposite explicit calendar labels, never order or substrings',()=>{
  assert.equal(workIndex(['work.ics','home.ifb']),0)
  assert.equal(workIndex(['Home-2028.ics','My WORK.ICS']),1)
  for(const pair of [['work.ics','export.ics'],['home.ics','home.ics'],['HomeWork.ics','Work.ics'],
    ['Work from Home.ics','Home.ics'],['network.ics','home.ics'],['a.ifb','b.ics']])
    assert.equal(workIndex(pair),-1)
})

test('preview uses both inputs, maps weekdays and distinguishes hard conflicts, options and time expiry',()=>{
  const pattern={earliest:780,deadline:900,length:40,walk:15,buffer:5,monToFri:[945,945,null,945,945]}
  const dates=weekdays('2027-01-12') // Tue, Wed off, Thu, Fri, Mon
  const work=[[[810,850]],[[940,960]],[],[],[[760,800]]]
  const home=[[[840,880]],[],[[925,930]],[[945,960]],[[775,810]]]
  const before=+new Date(2027,0,4,9)
  const pair=[work,home]
  const expected=['Choose hours','Off','Check conflict','Check conflict','Fits']
  assert.deepEqual(weekPreview(pattern,dates,pair,weeklyFit,before),expected)
  assert.deepEqual(weekPreview(pattern,dates,[home,work],weeklyFit,before),expected)
  assert.equal(weekPreview(pattern,dates,pair,weeklyFit,+new Date(2027,0,12,18))[0],'Check date')
})
