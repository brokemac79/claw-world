// Copied as scripts/day-template.mjs in the portable kit.
import {readFile} from 'node:fs/promises'
export const packed=true
export function dayTemplate(draft){
  return readFile(new URL(draft?'draft.template':'today.template',import.meta.url),'utf8')
}
