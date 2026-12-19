import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {serveDay} from '../snow-day/today.mjs'

test('the owner page is a static shell, and only a same-origin keyed request can plan',async t=>{
  const {head,counts,settings}=JSON.parse(readFileSync('snow-day/runs/filmed/private-day.json'))
  let attempted=0
  const {url,token,close}=await serveDay({initial:{head,counts},settings,read:()=>({head,counts}),
    now:()=>Date.parse('2026-12-19T10:00:00Z'),run:()=>{attempted++;throw Error('SECRET_OUTPUT')}})
  t.after(close)
  const page=await fetch(url)
  const html=await page.text()
  assert.ok(!html.includes(token)&&!html.includes(head)&&!html.includes(settings.date))
  assert.equal(page.headers.get('cache-control'),'no-store')
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.equal((await fetch(url+'/today')).status,404)
  const headers={'x-day-key':token,origin:url,'content-type':'application/json'}
  const post=(row,other={})=>fetch(url+'/today',{method:'POST',headers:{...headers,...other},body:JSON.stringify(row)})
  const open={op:'open'}
  for(const h of [{'x-day-key':'invalid'},{origin:'null'},{origin:'http://localhost'},{'content-type':'text/plain'}]){
    assert.equal((await post(open,h)).status,403)
  }
  for(const row of [null,[],{...open,path:'.'},{op:'approve'},{op:'decide',id:'bad',approve:true},
    {op:'adopt',id:'bad'},{op:'adopt',id:'1'.repeat(64),dir:'elsewhere'},
    {op:'plan',input:{},revision:'HEAD'},{op:'plan',input:{},revision:'1'.repeat(64),head}]){
    assert.equal((await post(row)).status,400)
  }
  assert.equal((await post({op:'plan',input:'x'.repeat(33000)})).status,413)
  const hello=await (await post(open)).json()
  assert.equal(hello.result.date,settings.date)
  assert.equal(attempted,0)
  for(const body of [{op:'notice',lines:['pickup 14:35 EXTRANEOUS'],walk:17},
    {op:'notice',lines:['pickup 14:35','pickup 14:10'],walk:17}]){
    const res=await (await post(body)).json()
    assert.equal(res.result.status,'blocked')
    assert.doesNotMatch(JSON.stringify(res),/EXTRANEOUS/)
  }
  assert.equal((await post({op:'notice',lines:['pickup 14:35'],walk:17,text:'unexpected'})).status,400)
  assert.equal(attempted,0)
  const response=await post({op:'plan',input:{...settings,meetings:'',imported:[]}})
  const data=await response.text()
  assert.equal(attempted,1)
  assert.doesNotMatch(data,/SECRET_OUTPUT/)
  const lines=data.trim().split('\n').map(s=>JSON.parse(s))
  assert.ok(lines[0].phase)
  assert.equal(lines.at(-1).result.status,'blocked')
})
