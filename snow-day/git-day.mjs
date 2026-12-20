import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {tally,estimate} from './change-set.mjs'
import {preferences} from './day-check.mjs'

const object=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
export function changes(dir,base){return revision(dir,base).counts}
export function revision(dir,base){
  if(!dir||base!==undefined&&!object.test(base))throw Error('Supply a repository folder and optionally a full, lowercase base commit ID.')
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('GIT_')))
  Object.assign(env,{GIT_NO_LAZY_FETCH:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'})
  function git(...args){
    const r=spawnSync('git',['--no-pager','-c','core.fsmonitor=false','-c','diff.ignoreSubmodules=none',...args],
      {cwd:dir,env,windowsHide:true,timeout:15000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']})
    if(r.status!==0)throw Error('Cannot read committed changes locally. Check the Git folder, base commit, history and size.')
    return r.stdout.toString('utf8')
  }
  const head=git('rev-parse','--verify','HEAD^{commit}').trim()
  if(!object.test(head))throw Error('Check the current revision.')
  if(git('rev-parse','--show-prefix')!=='\n')throw Error('Choose the top folder of the checkout, not a subfolder.')
  // Never treat an unavailable parent as a root commit and count the entire tree.
  const first=git('rev-list','--parents','--max-count=1',head).trim().split(' ')[1]
  const shallow=git('rev-parse','--is-shallow-repository').trim()==='true'
  if(!base&&!first&&shallow)throw Error('No local parent. Choose a local base commit or a checkout with history.')
  if(base&&git('cat-file','-t',base).trim()!=='commit')throw Error('Use a full base commit ID.')
  const refs=base||first?[base||first,head]:[head]
  const names=git('diff-tree','--root','-r','--no-commit-id','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=none','--name-only','-z',...refs,'--')
  if(!names)throw Error('No committed changes. Choose another base. Working files are ignored.')
  const counts=tally(names.slice(0,-1).split('\0'))
  estimate(counts)
  return {head,counts}
}

export function readDay(values,cwd){
  const dir=resolve(cwd,values.today??values.draft),base=values.base
  return {dir,base,initial:revision(dir,base),settings:dayDefaults(values)}
}
export function dayDefaults(values){
  const t=new Date()
  const local=new Date(t.getTime()-60000*t.getTimezoneOffset()).toISOString().slice(0,10)
  const settings=preferences({date:values.date??local,pickup:values.pickup??'14:30',walk:Number(values.walk??20),
    earliest:values.earliest??'09:00',deadline:values.deadline??'15:00'})
  return settings
}
