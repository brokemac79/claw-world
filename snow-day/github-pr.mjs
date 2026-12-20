// Standalone GitHub.com pull request input for a local planner. Use the
// operator's gh installation. Fetch metadata and current paths, never patches.
// No part of a response is placed on a command line or in a model prompt.
import {execFile} from 'node:child_process'
import {isDeepStrictEqual} from 'node:util'
import {tally,estimate} from './change-set.mjs'

const query=`query ClawWorldReview($owner:String!,$repo:String!,$number:Int!,$after:String){
  repository(owner:$owner,name:$repo){
    nameWithOwner
    pullRequest(number:$number){
      number state isDraft headRefOid baseRefOid changedFiles
      files(first:100,after:$after){
        totalCount nodes{path} pageInfo{endCursor hasNextPage}
      }
    }
  }
}`
const problem=()=>Error('Cannot confirm a complete, current pull request. Check the URL, existing gh access and that it is open with 1–500 changed files.')
const verify=ok=>{if(!ok)throw problem()}
const oid=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v)
export function parsePull(url){
  const m=typeof url==='string'&&url.length<=200&&
    /^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.-]{1,100})\/pull\/([1-9]\d{0,9})\/?$/.exec(url)
  if(!m||m[1].endsWith('-')||m[1].includes('--')||['.','..'].includes(m[2])||Number(m[3])>2147483647)
    throw Error('Use the full GitHub.com link to an open pull request, without query parameters.')
  return {owner:m[1],repo:m[2],number:Number(m[3])}
}
function github(variables){
  return new Promise((resolve,reject)=>{
    const child=execFile('gh',['api','graphql','--hostname','github.com','--input','-'],{
      timeout:15000,windowsHide:true,maxBuffer:2*1024*1024,
      env:{...process.env,GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1',GH_DEBUG:'',GH_PAGER:''}
    },(err,out)=>{
      if(err)return reject(problem())
      try{resolve(JSON.parse(out))}catch{reject(problem())}
    })
    child.stdin?.on('error',()=>reject(problem()))
    child.stdin?.end(JSON.stringify({query,variables}))
  })
}
export function pullReader(url,get=github){
  const source=parsePull(url)
  return async()=>{
    let previous,after=null
    const names=new Set(),cursors=new Set()
    for(let page=0;page<5;page++){
      const response=await get({...source,after}).catch(()=>{throw problem()})
      const repo=response?.data?.repository, pr=repo?.pullRequest
      verify(!response?.errors&&typeof repo?.nameWithOwner==='string'&&
        repo.nameWithOwner.toLowerCase()===(source.owner+'/'+source.repo).toLowerCase())
      verify(pr?.number===source.number&&pr.state==='OPEN'&&typeof pr.isDraft==='boolean'&&
        oid(pr.headRefOid)&&oid(pr.baseRefOid)&&pr.headRefOid!==pr.baseRefOid&&
        Number.isInteger(pr.changedFiles)&&pr.changedFiles>0&&pr.changedFiles<=500)
      const stamp={head:pr.headRefOid,base:pr.baseRefOid,draft:pr.isDraft,total:pr.changedFiles}
      verify(!previous||isDeepStrictEqual(stamp,previous))
      previous=stamp
      const files=pr.files,info=files?.pageInfo
      verify(files?.totalCount===stamp.total&&Array.isArray(files.nodes)&&
        files.nodes.length>0&&files.nodes.length<=100&&typeof info?.hasNextPage==='boolean')
      for(const node of files.nodes){
        const path=node?.path
        verify(typeof path==='string'&&path.length>0&&path.length<8192&&!path.includes('\0')&&!names.has(path))
        names.add(path)
      }
      if(!info.hasNextPage){
        verify(names.size===stamp.total)
        const counts=tally(names)
        estimate(counts)
        return {...stamp,counts}
      }
      after=info.endCursor
      verify(names.size<stamp.total&&typeof after==='string'&&after.length>0&&after.length<=2048&&!cursors.has(after))
      cursors.add(after)
    }
    throw problem()
  }
}
