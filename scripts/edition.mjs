import {readFeed} from '../world/server/feed.mjs'
import {writeFileSync} from 'node:fs'
const data=await readFeed()
console.log(data.release.tag,data.items.length,data.merges.length)
writeFileSync('world/client/edition.js','// Last verified public edition at build time.\nexport const edition='+JSON.stringify(data,null,1)+'\n')
