import {createHash} from 'node:crypto'
import {desk} from './release.mjs'
import {commitment,approvalTime} from './day-check.mjs'
export {inspectPlan,preferences,request} from './day-check.mjs'

export const binding=p=>createHash('sha256').update(commitment(p)).digest('hex')
export function privateDesk({settings,home,work,counts,approved}){
  const {date,pickup,walk}=settings
  const c=desk(counts)
  c.home={
    'inbox.txt':'School office confirmation. Collect at '+pickup+' local time.',
    'route.txt':'Walking takes '+walk+' minutes each way.',
    'diary.txt':'Protect both walks. Use only the confirmed time.'
  }
  c.work['busy.json']=JSON.stringify(home)
  return {privateDay:true,home:c.home,work:c.work,plan:{busy:home,after:work},
    day:date.replaceAll('-',''),stamp:approved?approvalTime(approved):undefined}
}
