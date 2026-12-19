import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const read=async name=>(await readFile(new URL('../snow-day/'+name,import.meta.url),'utf8')).replaceAll('\r\n','\n')
const art=async name=>(await readFile(new URL('../snow-day/art/'+name,import.meta.url))).toString('base64')

export async function workTemplate(){
  const script=(await read('work-card.js')).trim()
  const hash=createHash('sha256').update(script).digest('base64')
  const font=await art('dm-sans.woff2'),room=await art('work.webp')
  return (await read('work-card.html'))
    .replace('WORK_HASH',()=>hash)
    .replace('WORK_SCRIPT',()=>script)
    .replace('WORK_FONT',()=>font)
    .replace('WORK_IMAGE',()=>room)
    +'\n<!--'+(await read('art/OFL.txt')).replaceAll('-->','--&gt;')+'-->\n'
}
