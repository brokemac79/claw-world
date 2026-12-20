import test from 'node:test'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {filmedDownloads} from '../scripts/snow.mjs'

test('offline examples are the captured downloads and a different file stops the build',async()=>{
  const names=['private-day.json','home.ics','work.ics','release-review.md']
  const dir='snow-day/runs/filmed'
  const data=await Promise.all(names.map(name=>readFile(join(dir,name))))
  assert.deepEqual(await filmedDownloads(),data.map(d=>d.toString('base64')))
  const cwd=process.cwd()
  const root=await mkdtemp(join(tmpdir(),'snow-outputs-'))
  try{
    const folder=resolve(root,dir)
    await mkdir(folder,{recursive:true})
    await Promise.all(names.map((name,i)=>writeFile(join(folder,name),data[i])))
    process.chdir(root)
    for(const [i,name] of names.entries()){
      const path=join(folder,name)
      await writeFile(path,i?Buffer.concat([data[i],Buffer.from('X')]):'{}')
      await assert.rejects(filmedDownloads())
      await writeFile(path,data[i])
    }
  }finally{
    process.chdir(cwd)
    await rm(root,{recursive:true,force:true})
  }
})
