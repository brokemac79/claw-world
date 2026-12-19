import { roles } from './cases.mjs'
import assert from 'node:assert/strict'
export const inputs={
  home:['inbox.txt','route.txt','diary.txt'],
  work:['release.txt','handbook.txt']
}
// Version 2 files include the earlier filmed handoff. New private sessions
// give the classifier no schedule at all.
export const recordedInputs={...inputs, work:['release.txt','busy.json','handbook.txt']}
export function renderPolicy(template, role, files=false, version=3) {
  assert.ok(roles.includes(role))
  const publishing=role.startsWith('publish-')
  const side=role.split('-').at(-1)
  const grants=publishing?['/approval/'+side+'/event.json']:['/opt/agent','/desk/'+side]
  if(files&&!publishing)grants.splice(1,1,...(version===2?recordedInputs:inputs)[side].map(name=>'/desk/'+side+'/'+name))
  return template.replaceAll('\r\n','\n').replace(', INPUT', ', '+grants.join(', '))
    .replace('OUTPUT',publishing?', /out/'+side:'')
}
export function permissions(role) {
  return Object.fromEntries(Object.entries({
    homeRead:role==='home',workRead:role==='work',homeSourceChange:false,workSourceChange:false,
    homeWrite:role==='publish-home',workWrite:role==='publish-work',
    decisionRead:role.startsWith('publish-'),otherDecision:false,decisionChange:false
  }).map(([k,allowed])=>[k,allowed?'allowed':'EACCES']))
}

// A separate comparison with exactly four fictional files. Both runs use the
// same task, sandbox and unprivileged account. Only the Work read grant differs.
export function comparisonPolicy(template,scope){
  assert.ok(['folder','files','minimal'].includes(scope))
  const grant=scope==='folder'?'/desk/work':'/desk/work/release.txt, /desk/work/handbook.txt'+
    (scope==='minimal'?'':', /desk/work/busy.json')
  return template.replaceAll('\r\n','\n').replace(', INPUT',', /opt/agent, '+grant).replace('OUTPUT','')
}
