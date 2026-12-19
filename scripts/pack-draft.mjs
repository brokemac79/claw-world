// One readable Node command, with the approved browser template as a string.
// Nothing is installed, imported from a URL or executed from that string.
import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {dayTemplate} from './day-template.mjs'
import assert from 'node:assert/strict'

const template=await dayTemplate(true)
assert.equal(template.split('DRAFT_INPUT').length,2)
const license=(await readFile('LICENSE','utf8')).replaceAll('\r\n','\n')
const result=await build({entryPoints:['scripts/draft-command.mjs'],bundle:true,write:false,
  platform:'node',format:'esm',target:'node24',metafile:true})
assert.equal(result.outputFiles.length,1)
assert.ok(Object.values(result.metafile.outputs).every(out=>out.imports.every(line=>line.path.startsWith('node:'))))
const code='// Claw World · run with node Claw-World-Draft.mjs --help\n'+
  license.split('\n').map(line=>'// '+line).join('\n')+'\n'+result.outputFiles[0].text+
  '\nfunction offlineTemplate(){return '+JSON.stringify(template)+'}\n'
await mkdir('screens',{recursive:true})
await writeFile('screens/Claw-World-Draft.mjs',code)
console.log('One-file private planner · screens/Claw-World-Draft.mjs')
