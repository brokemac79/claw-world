import { prepareWeek } from './weekly.mjs'
import { pathToFileURL } from 'node:url'
prepareWeek()
const { saveTown } = await import('../hq/town/build.mjs')
const file = await saveTown(undefined, process.argv.includes('--mission'))
console.log(JSON.stringify({ mode: 'sample', file, link: pathToFileURL(file).href }))
