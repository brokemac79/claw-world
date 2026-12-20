// The ordinary checker and the optional private replay use the same input
// limits, approval digest and byte-for-byte calendars and checklist.
import {inspectDay,commitment} from './day-check.mjs'

export const names=['private-day.json','home.ics','work.ics','release-review.md']
const encoder=new TextEncoder()
export const equal=(b,s)=>{
  const expected=encoder.encode(s)
  return b.length===expected.length&&expected.every((v,i)=>b[i]===v)
}
export async function receipt(source,rules){
  if(!globalThis.crypto?.subtle)throw Error('No local digest')
  const data=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(source))
  const files=inspectDay(data,rules)
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode(commitment(data)))
  const hex=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  if(hex!==data.approval)throw Error('Approval mismatch')
  return {files,data}
}

export async function readSet(files){
  // Accept the suffix Chromium uses for a repeat download. Never open a
  // path from a receipt, infer a missing file or mix duplicate choices.
  const sorted=names.map(name=>files.filter(f=>f.name.replace(/ \(\d+\)(?=\.[^.]+$)/,'')===name))
  if(files.length!==4||sorted.some((list,i)=>list.length!==1||list[0].size>(i?8192:262144)))throw Error('Need four files')
  return Promise.all(sorted.map(async([f])=>new Uint8Array(await f.arrayBuffer())))
}
