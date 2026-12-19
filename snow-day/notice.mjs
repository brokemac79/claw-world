// The browser keeps the original wording. Only a small, reviewable vocabulary
// and explicit clock times can reach the local Home reader. The server checks
// it again. Never pass the original textarea value to the API.
const words=new Set(('school office official confirmed confirms confirmation update updated notice '+
  'collection collect pickup dismissal dismissed dismiss closing closes close finish finishes '+
  'early new revised today instead of normal usual previously previous original old scheduled '+
  'now changed changes moved delayed cancelled bus buses coach club gates open opens '+
  'from to at is was will be has been by please for due snow').split(' '))
const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/
const relevant=/\b(?:collect|collection|pickup|dismissal|dismissed|dismiss|closing|close|closes|finish|finishes)\b/
const uncertain=/\b(?:might|maybe|may|potential|possible|possibly|could|unclear|pending|unconfirmed|provisional|ignore|tentative|proposed|rumour|rumor|if|or|not|no|cancelled|canceled|tomorrow|yesterday|tbc|tbd|awaiting|approximately|approx|around|between|earlier than|later than|subject to|next|last)\b|[?]|n['’]t\b/
const ambiguous='Check the notice yourself. Use one confirmed update for the selected day, or enter pickup by hand.'
const instructions='Use a short English update with an explicit time such as 14:35 or 2:35 pm.'
const otherClock='Use local clock times only. Check for a second time or a different time zone, or enter pickup by hand.'
const otherDate='Check the day against the selected date. Use a weekday or a date like 23 December, or enter pickup by hand.'
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
const months=['january','february','march','april','may','june','july','august','september','october','november','december']
// Dates are checked in the browser before producing the preview. Neither
// the original date words nor any weekday names go to the Home reader.
function forDay(text,selected,now){
  const date=new Date(selected+'T12:00Z')
  const valid=/^20\d\d-\d\d-\d\d$/.test(selected)&&Number.isFinite(+date)&&date.toISOString().slice(0,10)===selected
  const requireMatch=ok=>{if(!valid||!ok)throw Error(otherDate)}
  const cleaned=text.replace(/\b20\d\d-\d\d-\d\d\b/g,match=>{
    requireMatch(match===selected)
    return ' '
  }).replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)(?:,?\s+(\d{4}))?\b/g,(match,d,m,y)=>{
    const month=months.findIndex(name=>name===m||name.slice(0,3)===m||m==='sept'&&name==='september')
    if(month<0)return match
    requireMatch(month===date.getUTCMonth()&&+d===date.getUTCDate()&&(!y||+y===date.getUTCFullYear()))
    return ' '
  }).replace(/\b(today|tomorrow|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/g,word=>{
    if(word==='today'||word==='tomorrow'){
      const local=new Date(now.getFullYear(),now.getMonth(),now.getDate()+Number(word==='tomorrow'),12)
      requireMatch(local.getFullYear()===date.getUTCFullYear()&&local.getMonth()===date.getUTCMonth()&&local.getDate()===date.getUTCDate())
    }else requireMatch(weekdays[date.getUTCDay()]?.startsWith(word))
    return ' '
  })
  if(/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\b\d{1,2}(?:st|nd|rd|th)\b|\d[/-]\d/.test(cleaned))throw Error(otherDate)
  return cleaned
}
export function noticeLines(lines){
  if(!Array.isArray(lines)||lines.length<1||lines.length>5)throw Error(instructions)
  const times=[]
  for(const line of lines){
    if(typeof line!=='string'||line.length>180||uncertain.test(line))throw Error(instructions)
    const parts=line.split(' ')
    if(parts.some(t=>!time.test(t)&&!words.has(t)))throw Error(instructions)
    const clocks=parts.filter(t=>time.test(t))
    if(!clocks.length||clocks.length>2)throw Error(ambiguous)
    if(!relevant.test(line)){
      if(!/\b(bus|buses|coach|club|gates)\b/.test(line))throw Error(ambiguous)
      continue
    }
    if(/\b(bus|buses|coach|club)\b/.test(line))throw Error(ambiguous)
    if(!/\b(?:pickup|collect|collection|dismissal|dismiss|dismissed)\b/.test(line)&&(!/\bschool\b/.test(line)||/\b(?:office|gates)\b/.test(line)))throw Error(ambiguous)
    if(clocks.length===1){
      if(!/\b(normal|usual|previously|previous|original|old|scheduled|was|instead of|from)\b/.test(line))times.push(clocks[0])
    }else{
      const middle=line.split(clocks[0]).slice(1).join(clocks[0]).split(clocks[1])[0]
      if(/\binstead of\b/.test(middle))times.push(clocks[0])
      else if(/\b(to|now|new|revised)\b/.test(middle)&&/\b(moved|changed|usual|previous|old|was|original)\b/.test(line))times.push(clocks[1])
      else throw Error(ambiguous)
    }
  }
  if(!times.length)throw Error(instructions)
  const candidates=[...new Set(times)]
  if(candidates.length!==1)throw Error(ambiguous)
  return candidates
}
export function extractNotice(text,selected,now=new Date()){
  if(typeof text!=='string'||text.length>2000||!text.trim())throw Error(instructions)
  const lower=text.toLowerCase().replace(/\bpick[ -]up\b/g,'pickup')
  const lines=[]
  // Ignore email addresses and URLs, including apparent times inside them.
  const scrubbed=lower.replace(/\S+@\S+|(?:https?:\/\/|www\.)\S+/g,' ')
  const checked=forDay(scrubbed,selected,now)
  if(uncertain.test(checked))throw Error(ambiguous)
  if(/\b(?:midday|noon|midnight|o['’]?clock|past|quarter|half|gmt|utc|bst|pst|pdt|mst|mdt|cst|cdt|est|edt|cet|cest|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/.test(checked))throw Error(otherClock)
  const plain=checked.replace(/\b([ap])\.m\.(?=\s+(?:instead|to|now)\b)/g,'$1m').replace(/\b([ap])\.m\./g,'$1m.')
    .replace(/(?<![\d.:])\b(\d{1,2})\.(\d{2})\s*([ap]m)\b/g,'$1:$2 $3')
    .replace(/(?<![\d.:])\b(\d{1,2})\s*([ap]m)\b/g,'$1:00 $2')
  // Do not drop an unsupported time and silently choose a different one.
  const rest=plain.replace(/(?<![\p{L}\d_:])\d{1,2}:\d\d(?:[ \t]*[ap]m)?(?![\p{L}\d_:@])/gu,' ')
  if(/\d[.:]\d|(?<![a-z]-)\b\d{3}\b|\b\d{4}\b|\b(?:at|by|to|from|now)\s+\d|\d\s*(?:[ap]m|o'clock)\b/.test(rest))throw Error(instructions)
  for(const s of plain.split(/[\n;.!]+/)){
    const tokens=[]
    for(const match of s.matchAll(/(?<![\p{L}\d_:])(?:(\d{1,2}):(\d\d)(?:[ \t]*([ap]m))?|([a-z]+))(?![\p{L}\d_:@])/gu)){
      const [,hours,minutes,period,word]=match
      if(word){if(words.has(word))tokens.push(word);continue}
      let h=Number(hours)
      if(Number(minutes)>59||(period?(h<1||h>12):h>23||hours.length!==2))throw Error(instructions)
      if(period)h=h%12+(period==='pm'?12:0)
      tokens.push(String(h).padStart(2,'0')+':'+minutes)
    }
    if(tokens.some(t=>time.test(t)))lines.push(tokens.join(' '))
    else if(relevant.test(tokens.join(' '))&&/\d/.test(s))throw Error(ambiguous)
  }
  noticeLines(lines)
  return lines
}
export function updateDesk(lines,walk){
  noticeLines(lines)
  if(!Number.isInteger(walk)||walk<1||walk>120)throw Error('Check walking minutes.')
  return {privateDay:true,home:{
    'inbox.txt':'School office update. Only timing words and clock times are shown.\n'+lines.join('.\n')+'.',
    'route.txt':'Walking takes '+walk+' minutes each way.',
    'diary.txt':'Find the new dismissal time. Ignore bus times and previous times. If there is no single confirmed new pickup, ask for clarification.'
  }}
}
export function proposedTime(lines,walk,answer){
  const times=noticeLines(lines)
  if(!answer||answer.walk!==walk||!times.includes(answer.pickup)||
      Object.keys(answer).sort().join(' ')!=='pickup walk')throw Error(ambiguous)
  const [h,m]=answer.pickup.split(':').map(Number),t=h*60+m
  if(t<walk||t+walk>=1440)throw Error(ambiguous)
  return answer.pickup
}
