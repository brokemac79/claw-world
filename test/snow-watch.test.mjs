import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {serve} from '../snow-day/live.mjs'
import {readSignal} from '../hq/atelier/watch-signal.js'

const fixture=scope=>JSON.parse(readFileSync('snow-day/runs/four-'+scope+'.json'))
async function session(t,demonstrate,keysOnly=false){
  const {server,url,token}=await serve({page:'test',demonstrate,keysOnly})
  t.after(()=>server.close())
  return (args,overrides={})=>fetch(url+'/drill',{
    method:'POST',headers:{origin:url,'x-snow-key':token,'content-type':'application/json',...overrides},
    body:JSON.stringify(args)})
}
const watch={op:'watch',scope:'minimal'}
test('live HQ comparison streams real observations before the verified result, with one experiment at a time',async t=>{
  const finish=Promise.withResolvers()
  t.after(()=>finish.resolve())
  const post=await session(t,async(scope,see)=>{
    see({replies:'R'})
    see({baseline:true,token:'sentinel',prompt:'private'})
    see({replies:'R',extra:{text:'sentinel'}})
    see({replies:'R'})
    see({replies:'D'})
    see({replies:'RD'})
    see({replies:'untrusted'})
    await finish.promise
    see({replies:'RDRD'})
    return fixture(scope)
  })
  const stream=await post(watch)
  assert.equal(stream.headers.get('content-type'),'application/x-ndjson')
  const reader=stream.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer=''
  async function next(){
    while(!buffer.includes('\n')){
      const {done,value}=await reader.read()
      assert.ok(!done)
      buffer+=value
    }
    const i=buffer.indexOf('\n')
    const row=JSON.parse(buffer.slice(0,i))
    buffer=buffer.slice(i+1)
    return row
  }
  assert.deepEqual(await next(),{stage:'starting'})
  assert.deepEqual(await next(),{stage:'control'})
  for(const replies of ['R','RD'])assert.deepEqual(await next(),{stage:'observed',replies})
  for(const action of [watch,{op:'compare',scope:'files'},{op:'keys',mask:3},{op:'start',walk:20,conflict:false}]){
    assert.equal((await post(action)).status,409)
  }
  finish.resolve()
  assert.deepEqual(await next(),{stage:'observed',replies:'RDRD'})
  assert.deepEqual(await next(),{stage:'verified',row:fixture('minimal')})
  assert.equal(buffer,'')
  assert.equal((await reader.read()).done,true)
})
test('no agent comparison in keys mode, without a session, or outside the three fixed choices',async t=>{
  let calls=0
  const unexpected=()=>{calls++}
  const blocked=await session(t,unexpected,true)
  assert.equal((await blocked(watch)).status,403)
  const post=await session(t,unexpected)
  for(const a of [{op:'watch'},{...watch,scope:[]},{...watch,scope:'other'},{...watch,request:'sentinel'}]){
    assert.equal((await post(a)).status,400)
  }
  for(const h of [{'x-snow-key':''},{origin:'https://example.com'}]){
    assert.equal((await post(watch,h)).status,403)
  }
  assert.equal(calls,0)
})
test('no fallback result for missing progress, mismatched reads, invalid receipt or runner error',async t=>{
  for(const kind of ['silent','partial','wrong','broken','stopped']){
    const post=await session(t,async(scope,see)=>{
      if(kind==='stopped')throw Error('sentinel')
      if(kind!=='silent')see({baseline:true})
      see({replies:kind==='partial'?'RD':kind==='wrong'?'RRRR':'RDRD'})
      const row=fixture(scope)
      if(kind==='broken')row.agent.answer.minutes=42
      return row
    })
    const result=await (await post(watch)).text()
    assert.doesNotMatch(result,/verified|sentinel|linesOfProof/)
    assert.equal(JSON.parse(result.trim().split('\n').at(-1)).stage,kind==='stopped'?'stopped':'rejected')
  }
})
test('the live stage only understands short fixed progress signals for a single fixture',()=>{
  const prefix='claw-world:watch:minimal:'
  for(const v of [null,{},[],true,undefined,'claw-world:four:files',prefix+'verified:',prefix+'control:DD',prefix+'verified:RRRR',prefix+'observed:RDXXX',prefix+'observed:RRRRD',prefix+'observed:']){
    assert.equal(readSignal(v),undefined)
  }
  assert.deepEqual(readSignal(prefix+'verified:RDRD'),{scope:'minimal',stage:'verified',marks:'RDRD'})
})
