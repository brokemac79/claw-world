// Minutes on one local civil day. No device, location or calendar access.
export const day = '20261221'
export const walks = [10,20,30]
export const stamp = m => String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0')
export const slot = (from,to) => ({start:stamp(from),end:stamp(to)})
export function schedule(walk, pickup=870, deadline=900, duration=30, earliest=780) {
  if (![walk,pickup,deadline,duration,earliest].every(Number.isSafeInteger) ||
    walk<1 || walk>120 || duration<1 || duration>240 || earliest<0 || pickup-walk<earliest ||
    pickup+walk>=1440 || deadline>=1440 || deadline<earliest) throw Error('Check the times and lengths.')
  const out=pickup-walk, back=pickup+walk
  const clash=deadline-duration<back && deadline>out
  const end=clash ? out : deadline
  const fits=end-duration>=earliest
  return {walk, pickup:stamp(pickup), busy:slot(out,back), before:slot(deadline-duration,deadline),
    clash, after:fits?slot(end-duration,end):null, earlier:fits?deadline-end:null}
}

export function calendar(date, interval, kind, created='20261219T000000Z') {
  if(typeof created!=='string'||!/^20\d{6}T\d{6}Z$/.test(created))throw Error('Invalid timestamp')
  const valid=x=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x)
  if(!['work','home'].includes(kind) || !/^20\d{6}$/.test(date) ||
    !valid(interval?.start) || !valid(interval?.end) || interval.start>=interval.end)
    throw Error('Invalid event')
  const iso=date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6)
  if(new Date(iso+'T00:00Z').toISOString().slice(0,10)!==iso) throw Error('Invalid date')
  const time=s=>date+'T'+s.replace(':','')+'00'
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Claw World//Snow Day//EN','BEGIN:VEVENT',
    'UID:snow-'+kind+'-'+time(interval.start)+'-'+interval.end.replace(':','')+'@claw.world.invalid',
    'DTSTAMP:'+created,'DTSTART:'+time(interval.start),'DTEND:'+time(interval.end),
    'SUMMARY:'+(kind==='home'?'School pickup and return':'Final release check'),
    'CLASS:PRIVATE','TRANSP:OPAQUE','END:VEVENT','END:VCALENDAR',''].join('\r\n')
}
