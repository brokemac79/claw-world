// The packager verifies every position, check and output hash in this sweep.
// The map is a second selector for those rows, never a policy runner.
export function installKeyMap(sweep,keys,choose){
  const by=id=>document.getElementById(id)
  const view=by('view-keys'),toggle=by('reveal-keys'),map=by('key-map')
  const grid=by('key-windows'),fix=by('key-fix')
  const granted=mask=>keys.filter(([bit])=>mask&bit)
  const written=sweep.filter(r=>r.result==='written')
  const minimum=written.filter(r=>!written.some(s=>s!==r&&(s.mask&r.mask)===s.mask))
  const target=minimum[0].mask
  const identical=written.every(row=>row.sha256===written[0].sha256)
  const number=mask=>String(mask+1).padStart(2,'0')
  const heading=view.querySelector('h3'),question=heading.textContent
  const task=by('key-task').textContent
  by('key-failed').textContent=sweep.length-written.length
  by('key-broad').textContent=written.length-minimum.length
  by('key-right').textContent=minimum.length

  function reveal(open){
    toggle.setAttribute('aria-expanded',open)
    toggle.textContent=open?'Hide trial map':'Reveal all '+sweep.length+' trials'
    view.classList.toggle('mapped',open)
    map.hidden=!open
    heading.textContent=open&&identical?'Two keys. Same file as five.':question
    by('key-task').textContent=open?written.length+' trials wrote the file. With just two keys, OpenShell blocked reads in both folders and writes to Home.':task
  }
  toggle.onclick=()=>{
    reveal(map.hidden)
    if(!map.hidden&&matchMedia('(max-width:910px)').matches){
      by('key-task').scrollIntoView({block:'start'})
    }
  }
  by('key-jump').onclick=()=>{
    by('grants').querySelector('button').focus({preventScroll:true})
    view.querySelector('.key-controls').scrollIntoView({block:'start'})
  }
  by('key-back').onclick=()=>{
    const windowButton=grid.querySelector('[aria-pressed=true]')
    windowButton.focus({preventScroll:true})
    windowButton.scrollIntoView({block:'center'})
  }
  // Borrow the already embedded city and street, not another copy of the artwork.
  for(const [source,host] of [['city','.key-town'],['verge','.key-street']]){
    const image=document.querySelector('#snow .'+source+'>img').cloneNode()
    image.className='key-scenery'
    map.querySelector(host).prepend(image)
  }

  // Gray order on both axes: even a corner's two neighbours are one key away.
  // The first axis is the two writer permissions, the other the three extras.
  const windows=[]
  for(const pair of [3,1,0,2])for(const extras of [0,4,12,8,24,28,20,16]){
    const row=sweep[pair|extras],button=document.createElement('button')
    const kind=row.result!=='written'?'blocked':row.mask===target?'ideal':'excess'
    const name=granted(row.mask).map(([,label,action])=>action+' '+label).join(', ')||'No keys'
    button.dataset.trial=row.mask
    button.dataset.kind=kind
    button.textContent=number(row.mask)
    button.title='Trial '+number(row.mask)+' · '+row.result+
      (kind==='ideal'?' · just right':kind==='excess'?' · too broad':'')+' · '+name
    button.setAttribute('aria-label',button.title)
    button.onclick=()=>choose(row.mask)
    windows.push(button)
    grid.append(button)
  }
  grid.onkeydown=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.target.disabled)return
    const index=windows.indexOf(e.target)
    if(index<0)return
    const vertical=getComputedStyle(grid).gridAutoFlow==='column'
    const x=index%8,y=Math.floor(index/8)
    const across={ArrowLeft:x>0?-1:0,ArrowRight:x<7?1:0}
    const down={ArrowUp:y>0?-8:0,ArrowDown:y<3?8:0}
    const arrows=vertical?{ArrowUp:across.ArrowLeft,ArrowDown:across.ArrowRight,
      ArrowLeft:down.ArrowUp,ArrowRight:down.ArrowDown}:{...across,...down}
    if(!Object.hasOwn(arrows,e.key))return
    e.preventDefault()
    if(!arrows[e.key])return
    const next=windows[index+arrows[e.key]]
    next.focus({preventScroll:true})
    next.click()
    next.scrollIntoView({block:'nearest'})
  }
  let previous
  function sync(row,local){
    const {mask}=row
    for(const button of windows){
      const selected=Number(button.dataset.trial)===mask
      button.tabIndex=selected?0:-1
      button.setAttribute('aria-pressed',selected)
    }
    const change=previous===undefined?[]:granted(mask^previous)
    const source=local?'Local test · choice':'Recorded trial'
    by('key-source').textContent=source+' '+number(mask)
    const extra=granted(mask&~target).length
    const outcome=row.result!=='written'?row.result:extra?
      'written · '+extra+' extra '+(extra===1?'key':'keys'):'just right'
    by('key-window-result').textContent=source+' '+number(mask)+' · '+outcome
    let delta=granted(mask).length+' of '+keys.length+' keys'
    if(change.length===1){
      const [[bit,label,action]]=change
      delta=(mask&bit?'Added ':'Removed ')+action.toLowerCase()+' · '+label
    }
    by('key-delta').textContent=delta
    previous=mask

    // One reversible replay at a time. Remove excess access before adding any.
    const steps=granted(mask&~target).concat(granted(target&~mask).sort(([a],[b])=>a-b))
    const focused=document.activeElement===fix
    fix.hidden=!steps.length
    if(steps.length){
      const [bit,label,action]=steps[0]
      fix.textContent=(mask&bit?'Remove ':'Add ')+action.toLowerCase()+' · '+label+' →'
      fix.setAttribute('aria-label','Replay the next recorded trial: '+fix.textContent.slice(0,-2))
      fix.onclick=()=>choose(mask^bit)
    }else{
      fix.onclick=null
      if(focused)by('show-checks').focus()
    }
  }
  return {sync,reset(){previous=undefined;reveal(false)}}
}
