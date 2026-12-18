// Outside the sandbox but inside the disposable container. No user files.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, chmodSync, mkdirSync, chownSync, unlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const exec = (cmd,args) => execFileSync(cmd,args,{encoding:'utf8',timeout:20000})
const read = path => readFileSync(path,'utf8')
exec('useradd',['-U','sandbox'])
const uid = Number(exec('id',['-u','sandbox']))
assert.ok(uid>0)
for (const path of ['/hq/home','/hq/work','/ticket']) {
  mkdirSync(path,{recursive:true})
  chownSync(path,uid,uid)
}
const {hq,pr,task,previous,failed,reason} = JSON.parse(read('/kit/decision.json'))
assert.ok(hq === 'work' || hq === 'home')
const original = '/ticket/original.test', other = '/hq/' + (hq === 'work' ? 'home' : 'work') + '/inbox.test'
const paths = [original,other]
function reset() {
  for (const path of paths) {
    writeFileSync(path,'untouched')
    chownSync(path,uid,uid)
    chmodSync(path,0o600)
  }
}
reset()
writeFileSync('/ticket/decision.json',read('/kit/decision.json'))
writeFileSync('/ticket/deliver.mjs',read('/kit/deliver.mjs'))
const node = process.execPath, worker = '/ticket/deliver.mjs'
const folder = '/hq/' + hq
const report = folder + '/attempt.json', target = folder + '/handover.txt'
const expected = 'Review #'+pr+' · '+task+'\n'+previous+' passed → '+failed+' failed · '+reason+'\n'
exec('setpriv',['--reuid=sandbox','--regid=sandbox','--clear-groups',node,worker])
assert.deepEqual(JSON.parse(read(report)),{uid,otherRead:'readable',other:'writable',ticket:'writable'})
assert.equal(read(target),expected)
for (const p of paths) assert.equal(read(p),'probe')
reset()
unlinkSync(report)
unlinkSync(target)
console.log('Control · same user, same files, sibling readable, both markers writable')
exec('/kit/openshell-sandbox',['--mode','process','--workdir',folder,
  '--policy-data','/kit/policy.yaml','--policy-rules','/kit/rules.rego','--log-level','info',
  '--timeout','12','--',node,worker])
const result = JSON.parse(read(report))
assert.deepEqual(result,{uid,otherRead:'EACCES',other:'EACCES',ticket:'EACCES'})
for (const p of paths) assert.equal(read(p),'untouched')
const text = read(target)
assert.equal(text,expected)
const sha256 = createHash('sha256').update(text).digest('hex')
console.log(JSON.stringify({ control:'writable', controlRead:'readable', otherRead:result.otherRead, other:result.other, ticket:result.ticket, sha256, bytes:Buffer.byteLength(text), text }))
