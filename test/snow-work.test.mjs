import test from 'node:test'
import assert from 'node:assert/strict'
import {workTemplate} from '../scripts/work-review.mjs'
import {reviewSteps,renderReview} from '../snow-day/work-review.mjs'
import {kinds,tally} from '../snow-day/change-set.mjs'
import {slot} from '../snow-day/plan.mjs'
import {exampleDay} from '../snow-day/evidence.mjs'

const example=exampleDay()
const plan={date:example.settings.date,counts:example.counts,work:example.work}
test('all 63 change combinations fit every 1–240 minute budget, or explicitly skip timing',()=>{
  for(let mask=1;mask<=63;mask++){
    const counts=Object.fromEntries(Object.keys(kinds).map((k,i)=>[k,Number(Boolean(mask&(1<<i)))]))
    for(let length=1;length<=240;length++){
      const work=slot(509,509+length)
      const {steps,timed,duration}=reviewSteps({counts,date:'2026-12-21',work})
      assert.equal(duration,length)
      assert.equal(timed,length>=steps.length)
      if(!timed){
        assert.ok(steps.every(s=>!s.window))
        continue
      }
      let next=work.start
      for(const step of steps){
        const [start,end]=step.window.split('–')
        assert.equal(next,start)
        assert.ok(start<end)
        next=end
      }
      assert.equal(next,work.end)
    }
  }
})
test('the approved Work sheet excludes identifiers, Home details, busy times and input extensions',async()=>{
  const template=await workTemplate()
  const data={...example,date:plan.date,work:{...plan.work,extra:'PRIVATE-NOTE'},extra:'PRIVATE-INFO'}
  const html=renderReview(template,data)
  assert.match(html,/13:13–13:43/)
  assert.match(html,/Find existing coverage/)
  assert.match(html,/Test the return path/)
  assert.doesNotMatch(html,/PRIVATE-|14:35|14:52|14:18|handbook\.txt|pickup|file:\/\//i)
  assert.ok(!html.includes(example.head))
  assert.ok(!html.includes(example.approval))
  assert.match(html,/default-src 'none'/)
  assert.notEqual(renderReview(template,data),html)
  for(const change of [{date:'2026-02-29'},{date:'</script>'},{counts:{...plan.counts,extra:1}},{work:slot(1,243)},{work:slot(10,10)},{work:{start:'09:00',end:'29:00'}}])
    assert.throws(()=>renderReview(template,{...data,...change}))
})
test('unmodified tests do not count as test evidence, documentation-only work skips runtime checks',()=>{
  const run=paths=>reviewSteps({...plan,counts:tally(paths)})
  const docs=run(['docs/guide.md'])
  assert.equal(docs.check,'copy')
  assert.deepEqual(docs.steps.map(s=>s.title),['Follow the instructions','Hand over the review'])
  const app=run(['app.js'])
  assert.equal(app.steps[1].title,'Find existing coverage')
  assert.equal(run(['app.js','tests/a.js']).steps[1].title,'Check the regression test')
})
