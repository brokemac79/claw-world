// Build from approved client paths only; never copy the local HQ or operator environment.
import {worldClient} from './world-client.mjs'
import {build} from 'esbuild'
import {cpSync,mkdirSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
const out=resolve(process.argv[2]||'site')
if(existsSync(out)&&readdirSync(out).some(x=>x!=='.git'&&x!=='.openai'))throw Error('Use a fresh output directory')
mkdirSync(out+'/.openai',{recursive:true})
await worldClient(out+'/dist/client')
for(const entry of readdirSync('world/drizzle',{recursive:true,withFileTypes:true})){
 if(entry.isSymbolicLink()||entry.isFile()&&!/^\d+_[\w]+\.sql$/.test(entry.name))throw Error('Unexpected build input: '+entry.name)
}
cpSync('world/drizzle',out+'/drizzle',{recursive:true})
await build({entryPoints:['world/server/index.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',outfile:out+'/dist/server/index.js'})
writeFileSync(out+'/.openai/hosting.json',JSON.stringify({project_id:'appgprj_6b22df19a3788191b9954af33fbe8d42',d1:'DB'},null,2)+'\n')
