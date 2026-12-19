// Only this fixed set of permission bits leaves the checked receipt.
// Order matches inspectDay: two agents, then their respective writers.
const probes=['homeRead','workRead','homeSourceChange','workSourceChange',
  'decisionRead','otherDecision','decisionChange','homeWrite','workWrite']

export function accessBits(rooms){
  return rooms.map(({control,checks})=>probes.map(key=>[control[key]==='allowed',checks[key]==='allowed']))
}

const desks=['Home','Work','Home writer','Work writer']

// Fixed artwork, not receipt text. The two outboxes have a sealed envelope.
function lodge(i){
  const writer=i>=2
  const emblem=writer?'<path d="M24 22h24v16H24z M24 23l12 9 12-9"/>':
    i===0?'<path d="M25 29l11-9 11 9m-19-2v11h16V27m-10 11v-7h4v7"/>':
    '<rect x="24" y="24" width="24" height="14" rx="2"/><path d="M32 24v-4h8v4m-16 6q12 5 24 0m-12 1v3"/>'
  return `<svg viewBox="0 0 72 48" aria-hidden="true" focusable="false">
    <path fill="#102137" stroke="#6185a1" d="M9 44V18L36 5l27 13v26z"/>
    <path fill="#a6674c" d="M50 14V5h7v12z"/>
    <path fill="none" stroke="#d4efff" stroke-linecap="round" stroke-width="4" d="M50 5h7M5 19L36 4l31 15"/>
    <path fill="currentColor" d="M14 43V21l22-11 22 11v22z"/>
    <path fill="#112638" d="M16 42V23l20-10 20 10v19z"/>
    <path fill="none" stroke="#9abbcf" stroke-width="2" d="M3 44h66M8 47h56"/>
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${emblem}</g>
  </svg>`
}

function part(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
}

export function accessMap(bits,recorded,privateWork){
  const map=document.createElement('details')
  map.className='access-map'
  const summary=part(map,'summary','North Pole Security')
  part(summary,'span',' Who could do what?')
  const body=part(map,'div',null,'access-body')
  part(body,'div',recorded?'Recorded example · NVIDIA OpenShell':'Selected files · Recorded NVIDIA OpenShell checks','tiny')
  const street=part(body,'div',null,'access-street')
  street.setAttribute('role','group')
  street.setAttribute('aria-label','Compare a role')
  const answer=part(body,'div',null,'access-answer')
  answer.setAttribute('aria-live','polite')
  answer.setAttribute('aria-atomic','true')
  part(body,'p','Same account, nine probes without the policy and nine with it. Off-limits reads used stand-ins.')
  const table=part(body,'table')
  const header=table.createTHead().insertRow()
  part(header,'th','Allowed?')
  const before=part(part(header,'th','Baseline'),'b')
  const after=part(part(header,'th','Enforced'),'b')
  const rows=table.createTBody()
  part(body,'p',privateWork
    ? 'Separate from these probes, Home made three read calls. Work made two. Its policy omitted the busy interval.'
    : 'These probes were not agent tool calls. Each agent made three read calls separately.')
  part(body,'p','Write probes used test files. Code, not a model, created each new local calendar file. No calendar service was tested.')
  part(body,'p','Recorded checks, not a fresh run. A match can’t prove who made or approved the files.','access-limit')

  function select(i){
    buttons.forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
    const side=i%2?'Work':'Home',other=i%2?'Home':'Work'
    const writer=i>=2
    const results=bits[i]
    const count=n=>results.filter(pair=>pair[n]).length
    answer.replaceChildren()
    part(answer,'strong',writer?'Only the '+desks[i]+' could create the local '+side+' calendar file.':
      i===1?'Work couldn’t read the school notice.':'Home couldn’t read the release notes.')
    part(answer,'span',writer?'It needed just its approved event to write to its own outbox.':
      i===1?'Work needed release notes, not pickup details.':
      'Home needed pickup details, not release notes.')
    before.textContent=count(0)+' of 9'
    after.textContent=count(1)+' of 9'
    table.setAttribute('aria-label',desks[i]+' permissions')
    rows.replaceChildren()
    const labels=['Read school notice','Read release notes','Write in Home inbox','Write in Work inbox',
      'Read '+side+' approval','Read '+other+' approval','Write in '+side+' approvals',
      'Write to Home outbox','Write to Work outbox']
    results.forEach((pair,n)=>{
      const tr=rows.insertRow()
      part(tr,'th',labels[n]).scope='row'
      for(const allowed of pair){
        const cell=tr.insertCell()
        cell.className=allowed?'access-yes':'access-no'
        const mark=part(cell,'span',allowed?'✓':'×')
        mark.setAttribute('aria-hidden','true')
        cell.append(allowed?'Yes':'No')
      }
    })
  }
  const buttons=desks.map((name,i)=>{
    const button=part(street,'button')
    button.type='button'
    button.innerHTML=lodge(i)
    part(button,'span',i%2?'Work':'Home')
    part(button,'small',i<2?'Agent':'Writer')
    button.setAttribute('aria-label',i<2?name+' agent':name)
    button.onclick=()=>select(i)
    button.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault()
      const next=(i+(e.key==='ArrowRight'?1:3))%4
      buttons[next].focus()
      select(next)
    }
    return button
  })
  select(1)
  map.ontoggle=()=>{
    if(map.open&&map.isConnected)summary.scrollIntoView({block:'start'})
  }
  return map
}
