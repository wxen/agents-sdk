// Usage: node run.mjs PATH_TO_CLI /absolute/path/to/adapter.mjs provider [diagnostics|heldOut|confirmation] [low|high] [both|baseline|sdk]
// The adapter exports run({provider,system,messages,depth,cap}) and supplies
// authentication outside the SDK. This script never prints generated text.
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {diagnostics,heldOut,confirmation,score} from './cases.mjs'
const [cli,file,provider,set='diagnostics',depth='low',variant='both']=process.argv.slice(2)
if (!cli || !file || !provider || !['diagnostics','heldOut','confirmation'].includes(set) || !['low','high'].includes(depth) || !['both','baseline','sdk'].includes(variant)) throw Error('bad arguments')
const {run}=await import(pathToFileURL(file))
const cases={diagnostics,heldOut,confirmation}[set]
const results=[]
for (let i=0; i<cases.length; ++i) {
  const test=cases[i]
  const messages=[{role:'user',content:test.prompt}]
  const prepared=JSON.parse(execFileSync(cli,{input:JSON.stringify({op:'prepare',messages,memories:test.memories??[],depth})+'\n',encoding:'utf8'}))
  if (!prepared.ok) throw Error('prepare failed')
  const arms=['baseline','sdk']
  if(i%2) arms.reverse()
  for(const arm of arms) {
    if(variant!=='both' && variant!==arm) continue
    const r=await run({provider,depth,cap:depth==='high'?1536:320,system:arm==='sdk'?prepared.system:'',messages:arm==='sdk'?prepared.messages:messages})
    const checks=score(test,r.complete?r.text:'')
    const row={model:r.model,depth,group:test.group,id:test.id,arm,checks,complete:r.complete,status:r.status,input:r.input,output:r.output,latency:r.latency}
    results.push(row)
    console.log(JSON.stringify(row))
  }
}
if (results.some(row=>!row.complete)) process.exitCode=2
