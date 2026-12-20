// Convert a selected calendar export to minute ranges for one or five dates. Never
// return the parsed calendar, source text, names, IDs or parser exceptions.
import ICAL from 'ical.js'
import {monthOccurrences} from './months.mjs'
const DAY=86400000,MIN=60000
import {maxBytes} from './calendar-transfer.mjs'
export {maxBytes}
export class BusyError extends Error {}
const stop=why=>{throw new BusyError(why)}
const incomplete=()=>stop('This calendar has an event I can’t place. Export a simpler week or enter the busy times by hand.')
const unsupported=()=>stop('One repeat pattern needs review. Export individual occurrences or enter those times by hand.')
const big=()=>stop('Choose a shorter export, up to 2 MB and 2,000 events.')
function wall(value){
  const raw=value.replace(/Z$/,'')
  const civil=raw.length===10?raw+'T00:00:00':raw
  const n=Date.parse(civil+'Z')
  if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,19)!==civil)incomplete()
  return n
}
function clock(){
  const formatters=new Map()
  function offset(time,zone){
    if(zone==='UTC')return 0
    if(!formatters.has(zone)){
      if(formatters.size>40)big()
      try{
        formatters.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
          hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}))
      }catch{stop('An event uses an unknown time zone. Export this week in UTC or type the busy times.')}
    }
    const parts={}
    for(const p of formatters.get(zone).formatToParts(time))parts[p.type]=+p.value
    return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second)-time
  }
  function instant(time,zone){
    if(zone==='UTC')return time
    // At a clock change there may be two answers, or no answer. Don't guess.
    const offsets=new Set([offset(time-DAY,zone),offset(time+DAY,zone)])
    const matches=[...offsets].filter(o=>offset(time-o,zone)===o)
    if(matches.length!==1)stop('A time falls on a clock change. Check the local times and enter that week by hand.')
    return time-matches[0]
  }
  return {instant,offset}
}
const props=(event,name)=>event[1].filter(([k])=>k===name)
function one(event,name){
  const values=props(event,name)
  if(values.length>1)incomplete()
  return values[0]
}
function point(prop,local){
  if(!prop||prop.length!==4||!['date-time','date'].includes(prop[2]))incomplete()
  const date=prop[2]==='date',v=prop[3]
  if(!v||date!==(v.length===10)||prop[1].tzid&&(date||v.endsWith('Z')))incomplete()
  const zone=v.endsWith('Z')?'UTC':prop[1].tzid||local
  if(typeof zone!=='string')incomplete()
  return {time:wall(v),zone,date}
}
function row(event,local){
  const begin=point(one(event,'dtstart'),local)
  const end=one(event,'dtend'),duration=one(event,'duration')
  let len
  if(end){
    const to=point(end,local)
    if(duration||to.zone!==begin.zone||to.date!==begin.date)incomplete()
    len=to.time-begin.time
  }else if(duration){
    len=ICAL.Duration.fromString(duration[3]).toSeconds()*1000
  }else if(begin.date)len=DAY
  if(!Number.isSafeInteger(len)||len<=0||len>366*DAY||begin.date&&len%DAY)incomplete()
  return {begin,len}
}
// A published VFREEBUSY snapshot can carry times without event titles.
// Never treat missing coverage, a free-only list or a request as availability.
function availability(component,days,local,instant,project){
  const utc=value=>{
    if(typeof value!=='string'||!value.endsWith('Z'))incomplete()
    return wall(value)
  }
  function endpoint(key){
    const p=one(component,key)
    if(!p||p[1].tzid||p[2]!=='date-time'||p.length!==4)incomplete()
    return utc(p[3])
  }
  if(component[2].length||['rrule','rdate','exdate','exrule'].some(k=>props(component,k).length))unsupported()
  const from=endpoint('dtstart'),until=endpoint('dtend')
  if(from>instant(days[0].t,local)||until<instant(days.at(-1).t+DAY,local))
    stop('This free/busy export misses part of the selected dates. Choose an export covering each full day.')
  let count=0
  for(const entry of props(component,'freebusy')){
    const type=(entry[1].fbtype||'BUSY').toUpperCase()
    if(entry[1].tzid||entry[2]!=='period'||entry.length<4||!['BUSY','BUSY-UNAVAILABLE','BUSY-TENTATIVE','FREE'].includes(type))incomplete()
    for(const pair of entry.slice(3)){
      if(!Array.isArray(pair)||pair.length!==2)incomplete()
      const a=utc(pair[0])
      const b=pair[1].startsWith('P')?a+ICAL.Duration.fromString(pair[1]).toSeconds()*1000:utc(pair[1])
      if(!Number.isSafeInteger(b)||b<=a||a<from||b>until)incomplete()
      if(type==='FREE')continue
      if(++count>2000)big()
      project(a,b)
    }
  }
  if(!count)stop('No busy periods found in this snapshot. Check the export or enter the times by hand.')
}
function parseBusy(source,dates,local){
  if(typeof source!=='string'||source.length>maxBytes)big()
  if(!Array.isArray(dates)||![1,5].includes(dates.length)||new Set(dates).size!==dates.length)incomplete()
  const {instant,offset}=clock()
  const days=dates.map(date=>({date,t:wall(date),blocks:[]}))
  const lower=days[0].t-2*DAY,upper=days.at(-1).t+3*DAY
  function project(a,b,allDay=false){
    if(b<lower||a>upper)return
    const start=allDay?a:a+offset(a,local)
    const finish=allDay?b:b+offset(b,local)
    if(!allDay&&(finish-start!==b-a||instant(start,local)!==a||instant(finish,local)!==b))
      stop('A meeting spans a local clock change. Enter it by hand for this week.')
    for(const day of days){
      const from=Math.max(0,Math.floor((start-day.t)/MIN)),to=Math.min(1440,Math.ceil((finish-day.t)/MIN))
      if(from<to)day.blocks.push([from,to])
    }
  }
  const raw=source.replace(/^\uFEFF/,'').trim()
  if(!/^BEGIN:VCALENDAR\r?\n/i.test(raw)||!/\r?\nEND:VCALENDAR$/i.test(raw)
    ||raw.match(/^BEGIN:VCALENDAR/igm)?.length!==1)incomplete()
  if((raw.match(/^BEGIN:VEVENT/igm)||[]).length>2000)big()
  // Check original interval/count tokens before the parser normalises zero
  // or drops duplicate keys. Ignore the observances in time zone definitions.
  let inEvent=false
  for(const line of raw.replace(/\r?\n[ \t]/g,'').split(/\r?\n/)){
    if(/^BEGIN:VEVENT$/i.test(line))inEvent=true
    if(/^END:VEVENT$/i.test(line))inEvent=false
    if(!inEvent||!/^RRULE[:;]/i.test(line))continue
    if(!/^RRULE:/i.test(line))unsupported()
    const seen=new Set()
    for(const part of line.slice(6).toUpperCase().split(';')){
      const [key,value,extra]=part.split('=')
      if(!key||!value||extra!==undefined||seen.has(key))unsupported()
      seen.add(key)
      if(['COUNT','INTERVAL'].includes(key)&&(!/^\d+$/.test(value)||!Number.isSafeInteger(+value)||+value<1))unsupported()
      if(['BYMONTHDAY','BYMONTH','BYSETPOS'].includes(key)&&!value.split(',').every(n=>/^[+-]?\d+$/.test(n)))unsupported()
    }
  }
  const cal=ICAL.parse(raw)
  if(cal[0]!=='vcalendar'||one(cal,'version')?.[3]!=='2.0'||cal[2].some(c=>!['vevent','vtimezone','vtodo','vjournal','vfreebusy'].includes(c[0])))incomplete()
  if(!['','PUBLISH'].includes(String(one(cal,'method')?.[3]||'').toUpperCase()))stop('Choose a calendar export rather than an invitation.')
  const events=cal[2].filter(e=>e[0]==='vevent')
  const snapshots=cal[2].filter(e=>e[0]==='vfreebusy')
  if(events.length!==(raw.match(/^BEGIN:VEVENT/igm)||[]).length||snapshots.length!==(raw.match(/^BEGIN:VFREEBUSY/igm)||[]).length)incomplete()
  if(snapshots.length){
    if(events.length||snapshots.length!==1)stop('Import one free/busy snapshot at a time, separate from events.')
    availability(snapshots[0],days,local,instant,project)
  }else if(!events.length)incomplete()
  const replaced=new Map(),masters=new Set()
  let remaining=60000
  for(const event of events){
    const id=one(event,'uid')?.[3],exception=one(event,'recurrence-id')
    if(!id)incomplete()
    if(exception){
      if(exception[1].range||one(event,'rrule'))unsupported()
      const p=point(exception,local)
      if(!replaced.has(id))replaced.set(id,[])
      replaced.get(id).push(p)
    }else{
      if(masters.has(id))stop('There are multiple versions of a meeting. Export a single calendar or enter the times manually.')
      masters.add(id)
    }
  }
  for(const event of events){
    if(one(event,'status')?.[3]?.toUpperCase()==='CANCELLED'||one(event,'transp')?.[3]?.toUpperCase()==='TRANSPARENT')continue
    const {begin,len}=row(event,local)
    const rule=one(event,'rrule')?.[3]
    if(props(event,'exrule').length||props(event,'rdate').length)unsupported()
    const excluded=new Set()
    function omit(item){
      if(item.date!==begin.date||item.zone!==begin.zone)unsupported()
      excluded.add(item.time)
    }
    for(const ex of props(event,'exdate'))for(const value of ex.slice(3))omit(point([...ex.slice(0,3),value],local))
    if(!one(event,'recurrence-id'))for(const ex of replaced.get(one(event,'uid')[3])||[])omit(ex)
    function add(time){
      if(time>upper||time+len<lower||excluded.has(time))return
      if(begin.date)return project(time,time+len,true)
      const a=instant(time,begin.zone),b=instant(time+len,begin.zone)
      if(b<=a||b-a!==len)stop('A meeting spans a clock change. Enter it by hand for this week.')
      project(a,b)
    }
    if(!rule){add(begin.time);continue}
    if(rule.count!==undefined&&(!Number.isInteger(rule.count)||rule.count<1||rule.until))unsupported()
    if(rule.interval!==undefined&&(!Number.isInteger(rule.interval)||rule.interval<1||rule.interval>365))unsupported()
    const {until,...repeat}=rule
    const limit=until&&wall(until)
    if(until&&begin.date!==(until.length===10))unsupported()
    function visit(time){
      if(time>upper)return false
      if(time+len<lower)return true
      if(until&&(until.endsWith('Z')?instant(time,begin.zone):time)>limit)return false
      add(time)
      return true
    }
    if(['MONTHLY','YEARLY'].includes(rule.freq)){
      monthOccurrences(rule,begin.time,upper,()=>{if(--remaining<0)big()},unsupported,visit)
      continue
    }
    if(!['DAILY','WEEKLY'].includes(rule.freq)||Object.keys(rule).some(k=>!['freq','count','until','interval','byday','wkst'].includes(k)))unsupported()
    if(rule.byday){
      if(rule.freq==='DAILY' && (rule.interval||1)>1)unsupported()
      const list=[rule.byday].flat()
      if(!list.includes(['SU','MO','TU','WE','TH','FR','SA'][new Date(begin.time).getUTCDay()]))unsupported()
      if(list.length>7||list.some(day=>!/^MO$|^TU$|^WE$|^TH$|^FR$|^SA$|^SU$/.test(day))||new Set(list).size!==list.length)unsupported()
    }
    const first=ICAL.Time.fromString(new Date(begin.time).toISOString().slice(0,begin.date?10:19))
    const iterator=ICAL.Recur.fromData(repeat).iterator(first)
    let previous=-Infinity
    for(let next=iterator.next();next;next=iterator.next()){
      if(--remaining<0)big()
      const time=wall(next.toString())
      if(time<=previous||previous===-Infinity&&time!==begin.time)unsupported()
      previous=time
      if(!visit(time))break
    }
  }
  return days.map(({date,blocks})=>{
    const merged=[]
    for(const [start,end] of blocks.sort((a,b)=>a[0]-b[0])){
      const last=merged.at(-1)
      if(last&&last[1]>=start)last[1]=Math.max(last[1],end)
      else merged.push([start,end])
    }
    return {date,blocks:merged}
  })
}

export function readBusy(source,dates,zone=Intl.DateTimeFormat().resolvedOptions().timeZone){
  try{return parseBusy(source,dates,zone)}
  catch(e){
    if(e instanceof BusyError)throw e
    incomplete()
  }
}
