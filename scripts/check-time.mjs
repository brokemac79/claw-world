// Compare a verified private day with explicit local exports. Never consult a
// live calendar, the current checkout or an event title to infer availability.
import {closeSync,constants,fstatSync,lstatSync,openSync,readSync} from 'node:fs'
import {resolve} from 'node:path'
import {inspect} from './verify-snow.mjs'

function calendar(path,limit){
  const file=lstatSync(path)
  if(!file.isFile()||!file.size||file.size>limit)throw Error()
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const stat=fstatSync(fd)
    if(!stat.isFile()||stat.dev!==file.dev||stat.ino!==file.ino||stat.size!==file.size)throw Error()
    // Bound the actual read even if the file grows after the size check.
    const data=Buffer.alloc(stat.size+1)
    let used=0
    while(used<data.length){
      const n=readSync(fd,data,used,data.length-used,null)
      if(!n)break
      used+=n
    }
    if(used!==stat.size)throw Error()
    return new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,used))
  }finally{closeSync(fd)}
}

async function check(args){
  const [folder,zoneFlag,zone,busyFlag,first,secondFlag,second]=args
  const files=args.length===7?[first,second]:[first]
  if(![5,7].includes(args.length)||zoneFlag!=='--zone'||busyFlag!=='--busy'||
    (args.length===7&&secondFlag!=='--busy')||[folder,...files].some(s=>!s.trim()||s.startsWith('--'))||
    !/^(?:UTC|[A-Za-z]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(zone))throw Error()
  const local=new Intl.DateTimeFormat('en',{timeZone:zone}).resolvedOptions().timeZone
  const path=resolve(folder)
  if(!lstatSync(path).isDirectory())throw Error()
  const {saved}=inspect(path)
  if(!saved)throw Error()

  // Load the locked parser only after verification, inside the safe error boundary.
  const {readBusy,maxBytes}=await import('../snow-day/busy.mjs')
  const blocks=source=>readBusy(source,[saved.settings.date],local)[0].blocks
  const slots=['Home','Work'].map(label=>{
    const role='publish-'+label.toLowerCase()
    const ranges=blocks(saved.rooms.find(r=>r.role===role).event)
    if(ranges.length!==1)throw Error()
    return {label,range:ranges[0]}
  })

  // Minute ranges are half-open. A shared minute counts once even across
  // two exports; a copy of an approved event is still a possible conflict.
  const busy=new Uint8Array(1440)
  for(const file of files){
    for(const [start,end] of blocks(calendar(file,maxBytes)))busy.fill(1,start,end)
  }
  const overlaps=[]
  for(const {label,range:[start,end]} of slots){
    const n=busy.subarray(start,end).reduce((sum,value)=>sum+value,0)
    if(n)overlaps.push(label+' has '+n+(n===1?' minute':' minutes')+' of possible overlap')
  }
  return overlaps
}

try{
  const overlaps=await check(process.argv.slice(2))
  if(overlaps.length){
    console.log(overlaps.join('. ')+'. This may include already imported events.')
    process.exitCode=2
  }else console.log('No overlap shown for Home or Work in the supplied exports. This is not proof of availability.')
}catch{
  console.log('Overlap unknown. Check the four approved files, time zone and calendar exports.')
  process.exitCode=1
}
