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
test('monthly times skip missing dates, respect ordinal weekdays, negative positions and exclusive exceptions',()=>{
  const check=(first,rule,day,expected=true)=>{
    const rows=sample(event('DTSTART:'+first+'T124500\nDURATION:PT20M\nRRULE:FREQ=MONTHLY;'+rule),[day])
    assert.deepEqual(rows,[expected?[[765,785]]:[]])
  }
  check('20260131','COUNT=2','2026-02-28',false)
  check('20260131','COUNT=2','2026-03-31')
  check('20260131','COUNT=2','2026-05-31',false)
  check('20260131','BYMONTHDAY=-1','2026-02-28')
  check('20260105','BYDAY=1MO;INTERVAL=2','2026-03-02')
  check('20260105','BYDAY=1MO;INTERVAL=2','2026-02-02',false)
  check('20260130','BYDAY=-1FR;UNTIL=20261225T124500','2026-12-25')
  check('20260130','BYDAY=-1FR;UNTIL=20261225T124459','2026-12-25',false)
  check('20260130','BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1','2026-02-27')
  check('20260130','BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1\nEXDATE:20260227T124500','2026-02-27',false)
  check('20260130','BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1\nEXDATE:20260227T124500','2026-02-26',false)
  const moved=event('DTSTART:20260105T100000\nDURATION:PT30M\nRRULE:FREQ=MONTHLY;BYDAY=1MO')+
    '\n'+event('RECURRENCE-ID:20260302T100000\nDTSTART:20260303T120000\nDURATION:PT1H')
  assert.deepEqual(sample(moved,weekdays('2026-03-02')),[[],[[720,780]],[],[],[]])
})
test('yearly holidays, leap day and a named timezone crossing a month boundary',()=>{
  assert.deepEqual(sample(event('DTSTART;VALUE=DATE:20181225\nRRULE:FREQ=YEARLY')), [[],[],[],[],[[0,1440]]])
  assert.deepEqual(sample(event('DTSTART;VALUE=DATE:20240229\nRRULE:FREQ=YEARLY;COUNT=2'),['2028-02-29']),[[[0,1440]]])
  assert.deepEqual(sample(event('DTSTART;VALUE=DATE:20241128\nRRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=4TH'),['2026-11-26']),[[[0,1440]]])
  assert.deepEqual(sample(event('DTSTART;TZID=America/New_York:20260131T230000\nDURATION:PT30M\nRRULE:FREQ=MONTHLY;BYMONTHDAY=-1'),['2026-07-01']),[[[240,270]]])
})
test('ambiguous or unrecognised recurrence filters hold exports',()=>{
  for(const pattern of ['YEARLY;BYDAY=1MO','YEARLY;BYMONTH=1,3','YEARLY;BYMONTH=0','MONTHLY;BYDAY=6MO',
    'MONTHLY;BYDAY=2MO','MONTHLY;BYSETPOS=1','MONTHLY;BYDAY=MO;BYSETPOS=0','MONTHLY;INTERVAL=0',
    'MONTHLY;COUNT=1;COUNT=2','MONTHLY;BYMONTHDAY=1x','MONTHLY;BYMONTHDAY=0','MONTHLY;BYHOUR=12']){
    assert.throws(()=>sample(event('DTSTART:20260105T100000\nDURATION:PT30M\nRRULE:FREQ='+pattern)),BusyError,pattern)
  }
})
test('malformed and unsupported files hold a plan without exposing calendar names or parser errors',()=>{
  for(const bad of ['DTSTART:20261221T130000\nDTEND:20261221T123000','DTSTART;VALUE=DATE:20261233','DTSTART:20261221T130000','DTSTART;TZID=Not/Real:20261221T120000\nDURATION:PT30M','DTSTART:20261221T120000\nDURATION:PT30M\nRRULE:FREQ=HOURLY','DTSTART:20261221T120000\nDURATION:PT30M\nRRULE:FREQ=WEEKLY;BYMONTH=1','DTSTART:20261221T120000\nDURATION:PT30M\nRDATE:20261222T140000','DTSTART:20261221T123000\nDURATION:PT0M','DTSTART:never returned']){
    assert.throws(()=>sample(event(bad)),e=>e instanceof BusyError&&!/never returned|private|Not\/Real/.test(e.message),bad)
  }
  assert.throws(()=>readBusy('fake',dates))
  assert.throws(()=>readBusy('A'.repeat(2**21+1),dates))
})
