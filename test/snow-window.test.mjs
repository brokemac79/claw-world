import {test} from 'node:test'
import assert from 'node:assert/strict'
import {weeklyFit,minutes,workBrief} from '../snow-day/week.mjs'
import {stamp,slot} from '../snow-day/plan.mjs'

const day={walk:20,pickup:'14:30',earliest:'13:45',length:30,deadline:'15:00',meetings:'',imported:[]}
const choices=row=>row.choices.map(c=>[c.cost,c.earliest,c.deadline,c.work.start,c.work.end])

test('fixed buffer and pickup conflicts take precedence over changing hours',()=>{
  const result=weeklyFit({...day,meetings:'13:50-14:03',imported:[[842,852],[870,925]]},10)
  assert.deepEqual(result.choices,[])
  assert.deepEqual(result.clashes.map(c=>c.split(' at ')[1]),['14:00–14:10.','14:10–14:12.','14:30–14:50.'])
  assert.deepEqual(choices(weeklyFit({...day,meetings:'13:30-14:00,14:50-15:17'},10)),
    [[45,'13:00','15:00','13:00','13:30'],[47,'13:45','15:47','15:17','15:47']])
  assert.throws(()=>weeklyFit({...day,meetings:'bad'},10))
  assert.throws(()=>weeklyFit(day,1.5))
})

test('one minute, ties, neither side, both edges and the last exportable minute',()=>{
  assert.deepEqual(choices(weeklyFit({...day,earliest:'13:41'},0)),
    [[1,'13:40','15:00','13:40','14:10'],[20,'13:41','15:20','14:50','15:20']])
  assert.deepEqual(choices(weeklyFit({...day,earliest:'14:00'},0)).map(c=>c[0]),[20,20])
  const late={...day,protect:false,earliest:'22:00',deadline:'23:50'}
  assert.deepEqual(choices(weeklyFit({...late,imported:[[0,1409]]},0)),[[9,'22:00','23:59','23:29','23:59']])
  assert.deepEqual(weeklyFit({...late,imported:[[0,1410]]},0).choices,[])
  assert.deepEqual(choices(weeklyFit({...late,earliest:'23:40',imported:[[0,1408],[1438,1440]]},0)),
    [[20,'23:28','23:58','23:28','23:58']])
  assert.doesNotMatch(workBrief([{date:'2026-12-21',work:slot(890,920)}],'15:00'),/due by|pickup|home/i)
})

test('compare windows with every possible minute start across 1,440 synthetic days',()=>{
  for(let i=0;i<1440;i++){
    const first=i*37%1438,deadline=Math.min(1439,first+1+i%98),length=1+i%240,buffer=i%31
    const imported=[i,(i+317)%1440,(i+971)%1440,first].map((s,j)=>[s,Math.min(s+1+(i+j*37)%143,1440)])
    const opts={...day,earliest:stamp(first),deadline:stamp(deadline),imported,length,protect:i%3!==0}
    const pad=opts.protect?buffer:0
    const row=weeklyFit(opts,pad)
    const overlaps=(s,e)=>imported.some(([a,b])=>a<e&&b>s)
    if(opts.protect&&overlaps(850-pad,890)){
      assert.ok(row.clashes)
      assert.deepEqual(row.choices,[])
      continue
    }
    let min=Infinity
    for(let start=0;start+length<=1439;start++){
      const end=start+length
      if(overlaps(start,end)||opts.protect&&start<890&&end>850-pad)continue
      min=Math.min(min,Math.max(0,first-start)+Math.max(0,end-deadline))
    }
    assert.equal(row.work?0:row.choices[0]?.cost??Infinity,min,'day '+i)
    for(const c of row.choices??[]){
      assert.deepEqual(weeklyFit({...opts,earliest:c.earliest,deadline:c.deadline},pad).work,c.work)
      assert.equal(minutes(c.work.end)-minutes(c.work.start),length)
      assert.equal(first-minutes(c.earliest)+minutes(c.deadline)-deadline,c.cost)
    }
  }
})
