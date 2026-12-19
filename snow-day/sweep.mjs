// 32 separate disposable runs. The CLI can never widen the normal policy.
import { withKit,room } from './run-room.mjs'
import { verifySweep } from './keys.mjs'
import { scenario } from './cases.mjs'
const c=scenario(20)
const approvals={home:c.plan.busy,work:c.plan.after}
const rows=await withKit(async dir=>{
  const rows=[]
  for(let i=0;i<32;i++){
    const row=await room(dir,'publish-work','experiment',c,approvals,'',i)
    console.error(i.toString(2).padStart(5,'0'),row.result)
    rows.push(row)
  }
  return rows
})
console.error(verifySweep(rows))
console.log(JSON.stringify(rows,null,2))
