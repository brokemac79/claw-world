// Build from approved client paths only; never copy the local HQ or operator environment.
import {build} from 'esbuild'
import {cpSync,mkdirSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
const out=resolve(process.argv[2]||'site')
if(existsSync(out)&&readdirSync(out).some(x=>x!=='.git'&&x!=='.openai'))throw Error('Use a fresh output directory')
mkdirSync(out+'/.openai',{recursive:true})
for(const name of ['client','drizzle']){
 const root=resolve('world',name)
 for(const entry of readdirSync(root,{recursive:true,withFileTypes:true})){
  if(entry.isSymbolicLink()||entry.isFile()&&!(name==='client'?/^(?:_headers|[a-zA-Z0-9.-]+\.(?:woff2|svg|js|html|css|mp4|txt))$/:/^\d+_[\w]+\.sql$/).test(entry.name))throw Error('Unexpected build input: '+entry.name)
 }
 cpSync(root,out+(name==='client'?'/dist/':'/')+name,{recursive:true})
}
cpSync('connector/beacon.mjs',out+'/dist/client/beacon.mjs')
await build({entryPoints:['world/server/index.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',outfile:out+'/dist/server/index.js'})
writeFileSync(out+'/.openai/hosting.json',JSON.stringify({project_id:'appgprj_6b22df19a3788191b9954af33fbe8d42',d1:'DB'},null,2)+'\n')
