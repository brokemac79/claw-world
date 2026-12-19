import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export function fillDay(html,draft){
  if(draft){
    assert.equal(html.split('DRAFT_INPUT').length,2)
    const data=JSON.stringify({counts:draft.counts,settings:draft.settings}).replaceAll('<','\\u003c')
    html=html.replace('DRAFT_INPUT',()=>data)
  }
  const hashes=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'")
  assert.equal(hashes.length,2)
  const policy="default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; img-src data:; font-src data:; worker-src blob:; connect-src 'self'; style-src 'unsafe-inline'; script-src "+hashes.join(' ')
  if(draft){
    const offline=policy.replace("frame-ancestors 'none'; ","").replace("connect-src 'self'","connect-src 'none'")
    html=html.replace('<head>',()=>'<head><meta http-equiv="Content-Security-Policy" content="'+offline+'">')
    return {html,policy:offline}
  }
  return {html,policy}
}
