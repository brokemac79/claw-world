// Calendar exports are floating local times. Check both ends in the current
// computer's zone. Old recordings remain replayable through the verifier.
function instant(date,clock){
  const wall=Date.parse(date+'T'+clock+':00Z')
  const local=new Date(date+'T'+clock+':00')
  const offset=local.getTimezoneOffset()
  if(!Number.isFinite(wall)||Number(local)!==wall+offset*60000)return
  // A repeated hour can map to two instants. Reject either interpretation.
  for(const shift of [-86400000,86400000]){
    const other=new Date(+local+shift).getTimezoneOffset()
    if(other!==offset&&new Date(wall+other*60000).getTimezoneOffset()===other)return
  }
  return +local
}
export function clockRisk(date,home,work,now=Date.now()){
  const events=[[home,'Your walk'],[work,'The release review']].sort(([a],[b])=>a.start.localeCompare(b.start))
  for(const [slot,what] of events){
    const start=instant(date,slot.start)
    const end=instant(date,slot.end)
    const minutes=Date.parse(date+'T'+slot.end+'Z')-Date.parse(date+'T'+slot.start+'Z')
    if(end-start!==minutes||minutes<=0)return 'A clock change affects these times. Choose a different slot or date.'
    if(start<=now)return what+' would start at '+slot.start+', which has passed. Choose a later pickup, deadline or date.'
  }
}
