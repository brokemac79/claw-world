// The only data crossing from a repository into planning is this closed
// vocabulary of counts. No free text from file paths, diffs or commit messages.
export const kinds={
  storage:['database','Check compatibility with the previous schema. Rehearse rollback on a disposable copy.'],
  packages:['dependencies','Confirm the lockfile matches the manifest. Test a clean install.'],
  delivery:['build or deployment','Rehearse the deployment and check the rollback target.'],
  runtime:['application or other','Exercise the changed behaviour and the previous happy path.'],
  tests:['tests','Run the affected suite and check the failure it should catch.'],
  docs:['documentation','Follow the changed instructions from a clean starting point.']
}
export function kind(path) {
  const s=path.toLowerCase()
  if(/(?:^|\/)(?:migrations?|schema|alembic|prisma|liquibase)(?:\/|$)|\.(?:sql|prisma|ddl)$/.test(s))return 'storage'
  if(/(?:^|\/)(?:package(?:-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|go\.(?:mod|sum)|cargo\.(?:toml|lock)|pyproject\.toml|requirements[^/]*\.txt|poetry\.lock|uv\.lock|composer\.(?:json|lock)|pom\.xml)$/.test(s))return 'packages'
  if(/(?:^|\/)(?:\.github\/workflows|\.circleci|deploy|terraform|helm|kubernetes|k8s)\/|(?:^|\/)(?:dockerfile|jenkinsfile|makefile|\.gitlab-ci\.yml|compose\.ya?ml)(?:\.|$)|\.tf$/.test(s))return 'delivery'
  if(/(?:^|\/)(?:tests?|__tests__|spec)\/|\.(?:test|spec)\.[^/]+$/.test(s))return 'tests'
  if(/\.(md|mdx|rst|adoc)$|(?:^|\/)(?:readme|changelog|license)(?:\.txt)?$/.test(s))return 'docs'
  return 'runtime'
}
export function tally(paths){
  const counts=Object.fromEntries(Object.keys(kinds).map(k=>[k,0]))
  for(const path of paths)counts[kind(path)]++
  return counts
}
export function estimate(counts){
  if(!counts||Object.keys(counts).length!==Object.keys(kinds).length)throw Error('Unexpected category.')
  const included=[]
  let total=0
  for(const k of Object.keys(kinds)){
    const n=counts[k]
    if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid count.')
    total+=n
    if(n)included.push(k)
  }
  if(!total||total>100000)throw Error('Choose between 1 and 100,000 changed paths.')
  const [check,minutes]=counts.storage?['migration',30]:total===counts.docs?['copy',10]:['regression',20]
  return {total,check,minutes,items:included.map(k=>kinds[k][1]),summary:included.map(k=>counts[k]+' × '+kinds[k][0]).join(' · ')}
}
export function handover(counts,date,work,chosen) {
  const {summary,check,minutes,items}=estimate(counts)
  const duration=chosen??minutes
  if(!Number.isInteger(duration)||duration<1||duration>240)throw Error('Invalid review duration.')
  return ['# Proposed release review','',date+' · '+work.start+'–'+work.end+' local time',
    duration+' min · '+check+' check'+(duration===minutes?'':' · custom duration'),summary,'',...items.map(item=>'- [ ] '+item),
    '- [ ] Record evidence and agree whether to ship.','',
    'Planning estimate based on changed paths. Confirm scope and time before proceeding. No checks have run.'].join('\n')
}
