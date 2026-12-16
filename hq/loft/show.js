// A separate source, not a text mask. In showcase mode the client never reads /state.
export const demo=location.hash==='#showcase'
const epoch=Date.UTC(2026,11,12,7)
const start=performance.now()
export function samples(){
 const tick=Math.floor((performance.now()-start)/10000)
 const now=epoch+tick*10000
 const jobs=['Research radar','Build report','Home energy'].map((name,i)=>({name,id:String(i),next:now+(i+1)*900000}))
 const runs=Array.from({length:3},(_,i)=>{
  const seq=tick+3-i,job=jobs[seq%3]
  return {id:String(seq),job:job.id,name:job.name,at:now-19000-i*10000,end:now-i*10000,result:'ok',duration:19000,delivery:'delivered'}
 })
 return {ok:true,theme:'Claw',serverTime:now,time:now,jobs,runs,host:{cores:4,load:'1.24',ram:36,uptime:24},activity:{sessions:1,helpers:0,queued:0,staff:[{role:'Ant',model:'Demo',since:now-31000}]},signals:{books:{count:12,latest:[]},hardware:{disk:42,free:62},pulls:[],vacuum:{label:'Docked',cleaning:false}}}
}
export function recording(panel,add){
 const mode=add(panel,'a',demo?'Leave showcase':'Preview showcase','choice')
 mode.href=demo?'/overview':'/overview#showcase'
 mode.onclick=e=>{e.preventDefault();location.href=mode.href;location.reload()}
 add(panel,'p','Real rooms, demo data. For a local recap, open Shift → Wrapped.')
}
