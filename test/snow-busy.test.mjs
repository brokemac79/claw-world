import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readBusy,BusyError} from '../snow-day/busy.mjs'
import {weekdays} from '../snow-day/week.mjs'
const dates=weekdays('2026-12-21')
const sample=(source,when=dates,tz='Europe/London')=>readBusy(['BEGIN:VCALENDAR','VERSION:2.0',source,'END:VCALENDAR'].join('\r\n'),when,tz).map(r=>r.blocks)
const event=(fields,id='a')=>['BEGIN:VEVENT','UID:'+id,'SUMMARY:never returned','DESCRIPTION:private',' '+('test'.repeat(20)),fields,'END:VEVENT'].join('\r\n')
test('project only busy ranges, combine adjacent slots, ignore transparent events and round out',()=>{
  assert.deepEqual(sample([
    event('DTSTART:20261221T130031Z\nDTEND:20261221T134501Z'),
    event('DTSTART:20261221T134500\nDURATION:PT30M','b'),
    event('DTSTART:20261221T150000\nDURATION:PT60M\nTRANSP:TRANSPARENT','d'),
    event('DTSTART:20261221T195900\nDURATION:PT1H\nSTATUS:CANCELLED','c')
  ].join('\n')),[[[780,855]],[],[],[],[]])
})
test('named zones, floating times, multi-day and all day follow civil dates with exclusive end',()=>{
  assert.deepEqual(sample(event('DTSTART;TZID=America/New_York:20261221T083000\nDTEND;TZID=America/New_York:20261221T090000')),[[[810,840]],[],[],[],[]])
  assert.deepEqual(sample(event('DTSTART:20261220T234500\nDTEND:20261222T002000')),[[[0,1440]],[[0,20]],[],[],[]])
  assert.deepEqual(sample(event('DTSTART;VALUE=DATE:20261222\nDTEND;VALUE=DATE:20261224')), [[],[[0,1440]],[[0,1440]],[],[]])
  assert.deepEqual(sample(event('DTSTART;VALUE=DATE:20261222')), [[],[[0,1440]],[],[],[]])
  assert.deepEqual(sample(event('DTSTART:20260706T130000Z\nDURATION:PT30M'),weekdays('2026-07-06')),[[[840,870]],[],[],[],[]])
})
test('weekly recurrences include weekdays, UNTIL and exceptions, using wall-clock rather than a fixed UTC offset',()=>{
  assert.deepEqual(sample(event('DTSTART;TZID=Europe/London:20260601T130000\nDURATION:PT30M\nRRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,FR;UNTIL=20261223T130000Z\nEXDATE;TZID=Europe/London:20261222T130000')),[[[780,810]],[],[[780,810]],[],[]])
  assert.deepEqual(sample(event('DTSTART:20261221T130000\nDURATION:PT30M\nRRULE:FREQ=DAILY;COUNT=3')+'\n'+event('RECURRENCE-ID:20261222T130000\nDTSTART:20261222T140000\nDURATION:PT1H')),[[[780,810]],[[840,900]],[[780,810]],[],[]])
  assert.deepEqual(sample(event('DTSTART;VALUE=DATE:20261221\nRRULE:FREQ=DAILY;COUNT=2')),[[[0,1440]],[[0,1440]],[],[],[]])
})
test('malformed and unsupported files hold a plan without exposing calendar names or parser errors',()=>{
  for(const bad of ['DTSTART:20261221T130000\nDTEND:20261221T123000','DTSTART;VALUE=DATE:20261233','DTSTART:20261221T130000','DTSTART;TZID=Not/Real:20261221T120000\nDURATION:PT30M','DTSTART:20261221T120000\nDURATION:PT30M\nRRULE:FREQ=HOURLY','DTSTART:20261221T120000\nDURATION:PT30M\nRRULE:FREQ=WEEKLY;BYMONTH=1','DTSTART:20261221T120000\nDURATION:PT30M\nRDATE:20261222T140000','DTSTART:20261221T123000\nDURATION:PT0M','DTSTART:never returned']){
    assert.throws(()=>sample(event(bad)),e=>e instanceof BusyError&&!/never returned|private|Not\/Real/.test(e.message),bad)
  }
  assert.throws(()=>readBusy('fake',dates))
  assert.throws(()=>readBusy('A'.repeat(2**21+1),dates))
})
