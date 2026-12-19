import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fit,calendarSet,weekdays,workBrief} from '../snow-day/week.mjs'
import {slot} from '../snow-day/plan.mjs'

const sample={walk:20,pickup:'14:30',earliest:'09:00',length:30,deadline:'15:00',meetings:''}
test('five weekdays skip weekends, including leap days and a year boundary',()=>{
  assert.deepEqual(weekdays('2026-12-31'),['2026-12-31','2027-01-01','2027-01-04','2027-01-05','2027-01-06'])
  assert.equal(weekdays('2024-02-24')[3],'2024-02-29')
  for(const d of ['2023-02-29','2099-12-30','','unknown'])assert.throws(()=>weekdays(d))
})
test('missed pickup or impossible meeting requires explicit attention',()=>{
  for(const change of [{meetings:'09:00-14:11'},{meetings:'14:49-14:51'},{earliest:'13:41'}])assert.ok(fit({...sample,...change}).error)
  for(const meetings of ['12:00-11:00','x','7:00-08:00','23:00-24:00','13:99-14:00','12:00-12:15,'])assert.throws(()=>fit({...sample,meetings}))
  assert.deepEqual(fit({...sample,meetings:'14:50-15:20,13:30-14:10,13:00-13:20'}).work,slot(750,780))
})
test('cross-check latest available slot minute by minute against 1,440 different meeting starts',()=>{
  for(let start=0;start<1440;start++){
    const len=5+(start%60),end=Math.min(start+len,1439)
    if(end===start)continue
    const m=slot(start,end)
    const actual=fit({...sample,meetings:m.start+'-'+m.end})
    if(start<890&&end>850){assert.ok(actual.error);continue}
    let slotEnd=900
    while((slotEnd>850&&slotEnd-30<890)||(slotEnd>start&&slotEnd-30<end))slotEnd--
    assert.deepEqual(actual.work,slot(slotEnd-30,slotEnd))
  }
})
test('a full work week has five private events, no meeting input and no pickup details in work exports',()=>{
  const rows=weekdays('2026-12-21').map(date=>({date,...fit(sample)}))
  const brief=workBrief(rows,'15:00')
  const work=calendarSet(rows,'work'),home=calendarSet(rows,'home')
  assert.doesNotMatch(brief+work,/pickup|school|14:30|14:50|home/i)
  assert.doesNotMatch(home,/release|work|13:40/i)
  for(const cal of [home,work]){
    assert.equal(cal.match(/BEGIN:VEVENT/g).length,5)
    assert.equal(new Set(cal.match(/UID:.+/g)).size,5)
    assert.equal(cal.match(/END:VCALENDAR/g).length,1)
    assert.equal(cal.match(/CLASS:PRIVATE/g).length,5)
    assert.doesNotMatch(cal,/ATTENDEE|METHOD:|RRULE/)
  }
  assert.throws(()=>calendarSet([],'work'))
  assert.throws(()=>calendarSet([...rows,{error:'no fit'}],'work'))
})
