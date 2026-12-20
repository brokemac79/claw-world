// Isolated child: the actual loopback server, but no real CLI, host probes or clock.
import {syncBuiltinESMExports} from 'node:module'
import {promisify} from 'node:util'
import child from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'

let now=Date.UTC(2026,0,1), page, reads=0, release
Date.now=()=>now
const calls=[]
function stub(){throw Error('Unexpected subprocess')}
stub[promisify.custom]=async (file,args)=>{
  const command=args.slice(0,args[0]==='health'?1:2).join(' ')
  calls.push(command)
  if(file!=='openclaw'||args.at(-1)!=='--json')throw Error('Unexpected CLI')
  if(command==='health')return {stdout:'{"ok":true}'}
  if(command==='cron list')return {stdout:'{"jobs":[]}'}
  if(command==='cron runs')return {stdout:'{"entries":[]}'}
  if(command!=='gateway call'||args[2]!=='sessions.list'||args[3]!=='--params')throw Error('Unexpected query')
  const q=JSON.parse(args[4])
  if(!q.activeOnly||!q.excludeCron||!q.excludeSystem||q.limit!==100||
     q.includeLastMessage!==false||q.includeDerivedTitles!==false)throw Error('Unexpected scope')
  reads++
  const value=page
  if(value?.hold)await new Promise(resolve=>{release=resolve})
  if(value===null)throw Error('PRIVATE error')
  return {stdout:JSON.stringify(value)}
}
child.execFile=stub
os.cpus=()=>[{}]
os.loadavg=()=>[0]
os.totalmem=os.freemem=os.uptime=()=>1
fs.statfs=async()=>({blocks:1,bfree:1,bavail:1,bsize:1})
const read=fs.readFile
fs.readFile=(file,...args)=>String(file).startsWith('/sys/')?Promise.reject(Error()):read(file,...args)
syncBuiltinESMExports()
process.on('message',message=>{
  now+=message.advance||0
  if('page' in message)page=message.page
  if(message.finish){release();release=undefined}
  process.send({now,reads,calls})
})
await import('../hq/server.mjs')
