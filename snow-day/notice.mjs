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
const uncertain=/\b(?:might|maybe|may|potential|possible|possibly|could|unclear|pending|unconfirmed|provisional|ignore|tentative|proposed|rumour|rumor|if|or|not|no|cancelled|canceled|tomorrow|yesterday)\b|[?]|n['’]t\b/
const ambiguous='Check the notice yourself. Use one confirmed update for the selected day, or enter pickup by hand.'
const instructions='Use a short English update with an explicit time such as 14:35 or 2:35 pm.'
export function noticeLines(lines){
  if(!Array.isArray(lines)||lines.length<1||lines.length>5)throw Error(instructions)
  const times=[]
  for(const line of lines){
    if(typeof line!=='string'||line.length>180||uncertain.test(line))throw Error(instructions)
    const parts=line.split(' ')
    if(parts.some(t=>!time.test(t)&&!words.has(t)))throw Error(instructions)
    const clocks=parts.filter(t=>time.test(t))
    if(!clocks.length||clocks.length>2)throw Error(ambiguous)
    if(!relevant.test(line)||/\b(bus|buses|coach|club)\b/.test(line))continue
    if(clocks.length===1){
      if(!/\b(normal|usual|previously|previous|original|old|scheduled)\b/.test(line))times.push(clocks[0])
    }else{
      const middle=line.split(clocks[0]).slice(1).join(clocks[0]).split(clocks[1])[0]
      if(/\binstead of\b/.test(middle))times.push(clocks[0])
      else if(/\b(to|now|new|revised)\b/.test(middle)&&/\b(from|moved|changed|usual|previous|old|was|original)\b/.test(line))times.push(clocks[1])
      else throw Error(ambiguous)
    }
  }
  if(!times.length)throw Error(instructions)
  const candidates=[...new Set(times)]
  if(candidates.length!==1)throw Error(ambiguous)
  return candidates
}
export function extractNotice(text){
  if(typeof text!=='string'||text.length>2000||!text.trim())throw Error(instructions)
  const lower=text.toLowerCase().replace(/\bpick[ -]up\b/g,'pickup')
  if(uncertain.test(lower))throw Error(ambiguous)
  const lines=[]
  // Ignore email addresses and URLs, including apparent times inside them.
  const plain=lower.replace(/\S*@\S*|(?:https?:\/\/|www\.)\S+/g,' ')
    .replace(/\b([ap])\.m\.(?=\s+(?:instead|to|now)\b)/g,'$1m').replace(/\b([ap])\.m\./g,'$1m.')
  // Do not drop an unsupported time and silently choose a different one.
  if(/(?<![\d:])\b\d{1,2}\s*[ap]m\b|\b\d{1,2}\.\d\d\b|\b\d{1,2}:\d{1,2}:\d{1,2}\b/.test(plain))
    throw Error(instructions)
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
