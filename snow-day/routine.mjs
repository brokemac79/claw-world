// Local preferences, never a saved calendar. Wall-clock minutes, Monday first;
// null means off and deliberately carries no pickup time.
const limit=512
const between=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max
const weekday=date=>new Date(date+'T12:00Z').getUTCDay()-1

function checked(value){
  const {version,earliest,deadline,walk,buffer,length,monToFri}=value
  if(version!==1||!between(earliest,0,1438)||!between(deadline,earliest+1,1439)||
      !between(walk,1,120)||!between(buffer,0,120)||!between(length,1,240)||
      !Array.isArray(monToFri)||monToFri.length!==5||monToFri.every(t=>t===null)||
      !monToFri.every(t=>t===null||between(t,walk+buffer,1439-walk)))
    throw Error('Invalid routine')
  return {version,earliest,deadline,walk,buffer,length,monToFri}
}

export function routine(settings,dates,pickups){
  const monToFri=Array(5).fill(null)
  dates.forEach((date,i)=>{monToFri[weekday(date)]=pickups[i]})
  return checked({...settings,version:1,monToFri})
}

export function onDates(pattern,dates){
  return dates.map(date=>pattern.monToFri[weekday(date)])
}

export async function readRoutine(file){
  if(!between(file.size,1,limit))throw Error('Invalid routine size')
  const bytes=await file.arrayBuffer()
  if(bytes.byteLength!==file.size)throw Error('Incomplete routine')
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  const value=JSON.parse(text)
  const pattern=checked(value)
  // No free text in v1. Round-trip the input keys too: JSON.parse alone loses
  // duplicate fields. Allow key ordering and ordinary JSON whitespace.
  if(Object.keys(value).length!==Object.keys(pattern).length||
      JSON.stringify(value)!==text.replace(/[ \t\n\r]/g,''))throw Error('Unexpected routine fields')
  return pattern
}
