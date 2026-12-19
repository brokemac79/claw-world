// Bounded civil-date subset of RFC 5545 §3.3.10. Each supported period
// selects days in a single month. Missing dates (such as February 30)
// don't count. Select positions before EXDATE or moved instances apply.
const weekdays=['SU','MO','TU','WE','TH','FR','SA']
const day=86400000

export function monthOccurrences(rule,first,upper,tick,stop,visit){
  const year=rule.freq==='YEARLY'
  const supported=['freq','interval','count','until','wkst','bymonthday','byday','bysetpos']
  if(year)supported.push('bymonth')
  if(Object.keys(rule).some(k=>!supported.includes(k)))stop()
  if(year&&rule.bymonth===undefined&&(rule.byday!==undefined||rule.bymonthday!==undefined))stop()
  const start=new Date(first)
  if(rule.bymonth!==undefined&&rule.bymonth!==start.getUTCMonth()+1)stop()
  function list(name){
    if(rule[name]===undefined)return []
    const values=[rule[name]].flat()
    if(!values.length||values.length>31||values.length!==new Set(values).size)stop()
    if(name!=='byday'&&values.some(n=>!Number.isInteger(n)||!n||Math.abs(n)>31))stop()
    return values
  }
  const days=list('bymonthday'),positions=list('bysetpos')
  const names=list('byday').map(value=>{
    const m=/^([+-]?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/.exec(value)
    if(!m)stop()
    return {index:Number(m[1]||0),weekday:weekdays.indexOf(m[2])}
  })
  if(positions.length&&!days.length&&!names.length)stop()
  if(!days.length&&!names.length)days.push(start.getUTCDate())
  const rank=(n,size,index)=>n>0?index===n-1:index===size+n
  const origin=start.getUTCMonth(),stride=(rule.interval||1)*(year?12:1)
  const time=first-Math.floor(first/day)*day
  let count=0
  for(let month=origin;;month+=stride){
    const base=Date.UTC(start.getUTCFullYear(),month,1)+time
    if(!Number.isFinite(base))stop()
    if(base>upper)return
    tick()
    const size=new Date(Date.UTC(start.getUTCFullYear(),month+1,0)).getUTCDate()
    const weekday=new Date(base).getUTCDay()
    const candidates=[]
    for(let i=0;i<size;i++){
      if(days.length&&!days.some(n=>rank(n,size,i)))continue
      if(names.length&&!names.some(({index,weekday:w})=>w===(weekday+i)%7&&
        (!index||index===Math.floor(i/7)+1||index===-Math.ceil((size-i)/7))))continue
      candidates.push(base+i*day)
    }
    for(const [i,t] of candidates.entries()){
      if(t<first||positions.length&&!positions.some(n=>rank(n,candidates.length,i)))continue
      if(!count&&t!==first)stop()
      if(t>upper||!visit(t)||++count===rule.count)return
    }
    // DTSTART must be an instance of its own rule. Never silently lose it.
    if(!count)stop()
  }
}
