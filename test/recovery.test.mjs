// SQLite rehearsal only. No source paths, credentials or live DB accepted.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {backup,DatabaseSync} from 'node:sqlite'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {exchange,signal} from '../connector/beacon.mjs'
import {setup,host,plot} from './world-fixture.mjs'

test('online backup to isolated restore: identity, rights and restrictions survive, access does not',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'world-drill-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const source=setup(new DatabaseSync(join(dir,'source.sqlite')))
 source.sqlite.exec('PRAGMA journal_mode=WAL')
 const secret=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
 source.env.WORLD_IDENTITY_KEY=secret
 const a=await source.login(1),b=await source.login(2)
 await source.api('save',a,plot)
 await source.api('save',b,{...plot,alias:'Second'})
 const device=await exchange(host,(await source.api('pair',a,{})).code,source.route)
 await signal(device,async()=>true,source.route)
 const saved=await source.api('export',a)
 const pending=await source.api('pair',a,{})
 const subject=(await source.api('me',b)).me.plot
 await source.api('moderate',a,{action:'suspend',plot:subject})
 await source.route(host+'/auth/github')
 source.env.WORLD_MODE='preview'
 await source.api('trial','',{})
 const snapshot=join(dir,'backup.sqlite')
 await backup(source.sqlite,snapshot)
 source.sqlite.close()
 assert.ok(!readFileSync(snapshot).includes(secret))
 const copy=new DatabaseSync(snapshot,{readOnly:true})
 const target=join(dir,'restored.sqlite')
 await backup(copy,target)
 copy.close()
 const db=new DatabaseSync(target)
 try{
  const restored=setup(db,false)
  await restored.api('ready','',undefined,503)
  restored.env.WORLD_IDENTITY_KEY=secret
  await restored.api('ready')
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  db.exec('BEGIN IMMEDIATE;'+readFileSync('scripts/quarantine-restore.sql','utf8')+'COMMIT;')
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  for(const table of ['flows','sessions','limits'])assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0)
  assert.equal(db.prepare('SELECT count(*) n FROM owners').get().n,2)
  assert.equal((await restored.api('me',a)).me,null)
  assert.deepEqual(await restored.api('directory'),[])
  await assert.rejects(exchange(host,pending.code,restored.route))
  assert.equal(await signal(device,async()=>true,restored.route),'disconnected')
  const again=await restored.login(1)
  const current=await restored.api('export',again)
  assert.equal(current.identity,saved.identity)
  assert.equal(current.alias,saved.alias)
  assert.notEqual(current.plot,saved.plot)
  assert.equal(current.paired,false)
  assert.equal(current.listed,false)
  assert.equal(current.lastBeat,null)
  await restored.api('save',await restored.login(2),plot,403)
  await restored.api('save',again,plot)
  assert.equal((await restored.api('directory')).length,1)
 }finally{db.close()}
})
