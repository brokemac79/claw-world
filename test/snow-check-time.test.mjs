import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {cpSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,unlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const cli=fileURLToPath(new URL('../scripts/check-time.mjs',import.meta.url))
const sample=new URL('../snow-day/runs/filmed/',import.meta.url)
const zone=['--zone','Europe/London']
const unknown='Overlap unknown. Check the four approved files, time zone and calendar exports.'
const clear='No overlap shown for Home or Work in the supplied exports. This is not proof of availability.'
const warning=counts=>counts+'. This may include already imported events.'

function fixture(t){
  const cwd=mkdtempSync(join(tmpdir(),'PRIVATE check '))
  t.after(()=>rmSync(cwd,{force:true,recursive:true}))
  const folder=join(cwd,'PRIVATE approved')
  cpSync(sample,folder,{recursive:true})
  function call(args,code,text=unknown,preload=[]){
    const env={PATH:'',TZ:'Asia/Tokyo'}
    if(process.env.SystemRoot)env.SystemRoot=process.env.SystemRoot
    const r=spawnSync(process.execPath,[...preload,cli,...args],{cwd,env,encoding:'utf8',timeout:8000,windowsHide:true})
    assert.equal(r.status,code)
    assert.equal(r.stderr,'')
    assert.equal(r.stdout,text+'\n')
  }
  const check=(files,code,text)=>call([folder,...zone,...files.flatMap(file=>['--busy',file])],code,text)
  function write(name,content){
    const path=join(cwd,'PRIVATE '+name+'.ics')
    writeFileSync(path,content)
    return path
  }
  function calendar(name,...ranges){
    const lines=['BEGIN:VCALENDAR','VERSION:2.0']
    for(const [i,[start,end,extra]] of ranges.entries()){
      lines.push('BEGIN:VEVENT','UID:PRIVATE-'+i,'SUMMARY:PRIVATE','URL:https://private.invalid/',
        'DTSTART:20261223T'+start,'DTEND:20261223T'+end)
      if(extra)lines.push(extra)
      lines.push('END:VEVENT')
    }
    return write(name,[...lines,'END:VCALENDAR',''].join('\r\n'))
  }
  return {folder,call,check,write,calendar}
}

test('both boundaries touch safely; one minute on either side warns; only explicit zone matters',t=>{
  const {folder,call,check,calendar}=fixture(t)
  // Approved fictional Work 13:13–13:43 and Home 14:18–14:52.
  const adjacent=calendar('edges',['120000','131300'],['134300','141800'],['145200','153000'],
    ['140000','150000','TRANSP:TRANSPARENT'],['130000','140000','STATUS:CANCELLED'])
  check([adjacent],0,clear)
  check([calendar('work',['131200','131400'])],2,warning('Work has 1 minute of possible overlap'))
  check([calendar('home',['145100','145300'])],2,warning('Home has 1 minute of possible overlap'))
  const utc=calendar('utc',['181300Z','181400Z'])
  check([utc],0,clear)
  call([folder,'--zone','America/New_York','--busy',utc],2,warning('Work has 1 minute of possible overlap'))
})

test('count the union across exports once, including copies of the approved events; do not write',t=>{
  const {folder,calendar,check}=fixture(t)
  const a=calendar('one',['131000','132300'],['142000','142700'])
  const b=calendar('two',['132000','133300'],['142300','143200'])
  const files=readdirSync(folder).map(name=>join(folder,name))
  const contents=()=>[...files,a,b].map(path=>readFileSync(path))
  const before=contents()
  for(const pair of [[a,b],[b,a]])check(pair,2,warning('Home has 12 minutes of possible overlap. Work has 20 minutes of possible overlap'))
  check([a,a],2,warning('Home has 7 minutes of possible overlap. Work has 10 minutes of possible overlap'))
  check([join(folder,'home.ics'),join(folder,'work.ics')],2,warning('Home has 34 minutes of possible overlap. Work has 30 minutes of possible overlap'))
  assert.deepEqual(readdirSync(folder).map(name=>join(folder,name)),files)
  assert.deepEqual(contents(),before)
})

test('missing, changed or extra saved files fail before calendar access; no JSON-only shortcut',t=>{
  const {folder,calendar,call}=fixture(t)
  const busy=calendar('busy',['130000','150000'])
  // Stop with a distinct exit if the CLI even stats the export before verification.
  const guard=`import fs from 'node:fs'; import {syncBuiltinESMExports} from 'node:module'
    for(const key of ['lstatSync','openSync','readFileSync']){
      const original=fs[key]
      fs[key]=(path,...args)=>{if(path===process.argv.at(-1))process.exit(99);return original(path,...args)}
    }
    syncBuiltinESMExports()`
  const reject=path=>call([path,...zone,'--busy',busy],1,unknown,['--import','data:text/javascript,'+encodeURIComponent(guard)])
  reject(join(folder,'private-day.json'))
  for(const name of readdirSync(folder)){
    const file=join(folder,name),data=readFileSync(file)
    unlinkSync(file)
    reject(folder)
    writeFileSync(file,name==='private-day.json'?data.toString().replace(/"approval"\s*:\s*"/,'"approval":"PRIVATE'):Buffer.concat([data,Buffer.from('PRIVATE')]))
    reject(folder)
    writeFileSync(file,data)
  }
  writeFileSync(join(folder,'extra'),'PRIVATE')
  reject(folder)
})

test('invalid zone, missing or extra flags, incomplete or nonregular exports return only unknown',t=>{
  const {folder,call,check,calendar,write}=fixture(t)
  const a=calendar('real format',['131300','134300'])
  for(const name of ['Europe/PRIVATE','+01:00','local',''])call([folder,'--zone',name,'--busy',a],1)
  for(const args of [[],[folder,'--busy',a],[folder,...zone],[folder,...zone,'--busy'],
    [folder,...zone,'--busy',a,...zone],[folder,...zone,'--busy',a,'--busy',a,'--busy',a]])call(args,1)
  for(const bad of [folder,join(folder,'missing.ics'),write('broken','PRIVATE'),write('utf8',Buffer.from([255])),
    write('large',Buffer.alloc(2*1024*1024+1)),calendar('rule',['130000','140000','RRULE:FREQ=SECONDLY'])]){
    check([a,bad],1)
  }
  if(process.platform!=='win32'){
    const link=join(folder,'..','linked.ics')
    symlinkSync(a,link)
    check([link],1)
  }
})
