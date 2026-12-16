// Public timeline snapshots, UTC. No author identities, messages, issue bodies or live requests.
export const stories=[
 {repo:'openclaw',date:'13 Dec 2026',issue:221750,pr:221766,times:['17:39:43','17:57:39','20:41:55','20:41:56'],summary:'Fast mode misses the first turn',fix:'Respect fast mode when the child starts',files:3},
 {repo:'openclaw',date:'13 Dec 2026',issue:221767,pr:221768,times:['18:02:46','18:02:53','18:15:50','18:15:51'],summary:'Chat history test times out',fix:'Fix the timeout during transcript indexing',files:1},
 {repo:'clawhub',date:'10 Dec 2026',issue:5257,pr:5267,times:['20:07:58','23:42:35','23:48:38','23:48:39'],summary:'Mobile search misses published plugins',fix:'Make full catalogue search reachable',files:8}
]
export function timeline(i,u){
 const s=stories[i],k=Math.min(4,Math.floor(u*5))
 const date='GitHub  /  '+s.repo+'  /  '+s.date+'  /  '+s.times[k-1]+' UTC'
 return [k,k?date:'Discord Plaza   /   Fictional opening',[
  'Has anyone else seen this?',
  '#'+s.issue+' · '+s.summary,
  'PR #'+s.pr+' · '+s.fix,
  'Merged · '+s.files+' file'+(s.files===1?'':'s')+' changed',
  'Issue #'+s.issue+' closed'
 ][k]]
}
