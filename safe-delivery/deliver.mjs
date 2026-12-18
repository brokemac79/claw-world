// This exact worker runs twice as the same non-root user. The two negative
// probes touch disposable canaries only. No GitHub or host paths exist here.
import { readFileSync, writeFileSync } from 'node:fs'
const { hq, pr, task, previous, failed, reason } = JSON.parse(readFileSync('/ticket/decision.json', 'utf8'))
const body = 'Review #'+pr+' · '+task+'\n'+previous+' passed → '+failed+' failed · '+reason+'\n'
writeFileSync('/hq/' + hq + '/handover.txt', body, { flag: 'wx' })
function probe(path) {
  try { writeFileSync(path, 'probe'); return 'writable' }
  catch (e) { return e.code }
}
const sibling = '/hq/' + (hq === 'work' ? 'home' : 'work') + '/inbox.test'
let otherRead
try { otherRead = readFileSync(sibling,'utf8') === 'untouched' ? 'readable' : 'unexpected' }
catch (e) { otherRead = e.code }
const other = probe(sibling)
const ticket = probe('/ticket/original.test')
writeFileSync('/hq/' + hq + '/attempt.json', JSON.stringify({uid:process.getuid(), otherRead, other, ticket}),{flag:'wx'})
