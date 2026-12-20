import {installWeek} from './week.mjs'

// Replace a preview URL on every edit. Only the planner's explicit save
// actions initiate downloads; no storage or file handles between visits.
const urls=new Map()
function file(id,content,type){
  if(urls.has(id))URL.revokeObjectURL(urls.get(id))
  if(content===null){urls.delete(id);return}
  const url=URL.createObjectURL(new Blob([content],{type}))
  urls.set(id,url)
  return url
}
function save(name,content){
  const link=document.createElement('a')
  link.href=file('download',content,'application/json')
  link.download=name
  link.click()
}

// A reload starts a new plan, not the previously scrolled-to edit.
history.scrollRestoration='manual'
const by=id=>document.getElementById(id)
const edit=by('week-edit')
document.querySelector('header').append(edit)
edit.textContent='Edit times & import ↓'
by('week-reset').textContent='Reset to today'
by('week-reset').title='Clear imports, changes and edits and start from today'
const hint=document.createElement('p')
hint.id='away-hint'
hint.textContent='In your private HQ, open Find → While I’m away → Use home.ics and choose your latest Home .ics.'
by('week-details').before(hint)
for(const input of document.querySelectorAll('input'))input.autocomplete='off'
installWeek(file,WEEK_WORKER,WEEK_REVIEWS,null,save,{startToday:true})
// Keep the next available start above the fold after today’s pickup.
by('week-kind').parentElement.after(by('week-forward'))
