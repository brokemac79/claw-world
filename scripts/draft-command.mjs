// Source for the portable one-file draft. Build with scripts/pack-draft.mjs.
import {parseArgs} from 'node:util'
import {realpath,mkdtemp,writeFile} from 'node:fs/promises'
import {isAbsolute,join,relative,sep} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {readDay} from '../snow-day/git-day.mjs'
import {fillDay} from '../snow-day/day-view.mjs'

const help=`Claw World · private offline draft · Node 24+ and Git
node Claw-World-Draft.mjs --draft "/path/to/checkout" --date YYYY-MM-DD --pickup 14:30 --walk 20 --deadline 15:00
Optional flags include --earliest 09:00, --base <full local commit ID> and --check.
Reads committed path categories only. No server, model, network connection or calendar writes.
Open the returned temporary file locally. Keep it private. It contains timing and category counts.`

async function start(){
  if(Number(process.versions.node.split('.')[0])<24)throw Error('Use Node 24 or newer.')
  const {values}=parseArgs({options:{draft:{type:'string'},date:{type:'string'},pickup:{type:'string'},
    walk:{type:'string'},earliest:{type:'string'},deadline:{type:'string'},base:{type:'string'},
    check:{type:'boolean'},help:{type:'boolean'}}})
  if(values.help)return console.log(help)
  if(!values.draft)throw Error(help)
  const {dir,settings,initial:{counts}}=readDay(values,process.cwd())
  const temp=await realpath(tmpdir())
  const rel=relative(await realpath(dir),temp)
  if(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep))
    throw Error('Choose a private temporary directory outside the Git project.')
  if(values.check)return console.log('Offline draft inputs checked. No files written.')
  const {html}=fillDay(offlineTemplate(),{counts,settings})
  const folder=await mkdtemp(join(temp,'claw-world-'))
  const file=join(folder,'Claw-World-Draft.html')
  await writeFile(file,html,{flag:'wx',mode:0o600})
  console.log('Private snapshot in a temporary folder. Keep this file outside the checkout. Return the exact local link to the owner.')
  console.log(pathToFileURL(file).href)
}
start().catch(error=>{console.error(error.code?'Unable to create a private draft. Use --help and check the temporary folder.':error.message);process.exitCode=1})
