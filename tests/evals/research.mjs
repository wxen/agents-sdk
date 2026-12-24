// Small, closed-document study. Workers receive synthetic records only.
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
const [cli,file,provider,depth="low",scale="short",ceiling="1536"]=process.argv.slice(2)
if (!provider) throw Error('Usage: node research.mjs CLI ADAPTER PROVIDER [low|high|mixed] [short|long] [high-token-cap]')
const {run}=await import(pathToFileURL(file))
function agent(input) {
  const r=JSON.parse(execFileSync(cli,{input:JSON.stringify(input)+'\n',encoding:'utf8'}))
  if(!r.ok) throw Error('SDK operation failed')
  return r
}
const tasks=[
  {
    id:'venue', query:'Choose the cheapest venue available on Friday for 90 people with step-free access. The quote must include equipment.',
    docs:[
      ['A1','Prices and equipment','Maple 300 + equipment 240. Pine 460 including equipment. Birch 390 including equipment. Ash 490 including equipment.'],
      ['A2','Capacity and dates','Maple accepts 110 on Friday. Pine accepts 94 on Friday. Birch can only accept 82 on Friday. Ash accepts 100 on Friday.'],
      ['A3','Wheelchair access','Only Pine uses stairs as its sole entrance. Maple, Birch and Ash have accessible entrances.']
    ],
    expected:[/Ash/i,/490/,/540|240/,/82/,/stair|access/i]
  },
  {
    id:'shipping',query:'Choose the cheapest carrier to deliver a refrigerated crate within 24 hours. Insurance is mandatory. Today is Monday.',
    docs:[
      ['B1','Carrier prices','North: 58 plus 15 insurance. West: 64 including insurance. South: 70 including insurance. East: 55 including insurance.'],
      ['B2','Transit times','North: 18 hours. West: 28 hours. South: 23 hours. East: 16 hours.'],
      ['B3','Refrigeration','North, West and South have daily refrigerated service. East only runs refrigerated service on weekends.']
    ],
    expected:[/South/i,/70/,/73|15/,/28/,/weekend|refrigerat/i]
  },
  {
    id:'contract',query:'Choose the least expensive plan for 12 months for a team of five that needs local export every week, including setup fees.',
    docs:[
      ['C1','Pricing','Mint is 25 per month plus a one-time fee of 80. Blue is 30 per month with no fee. Gold is 22 per month with no fee. Pink is 19 per month plus 40 setup.'],
      ['C2','Account limits','Mint and Blue cover six seats. Gold has four seats and no expansion. Pink covers ten seats.'],
      ['C3','Export','Mint, Gold and Blue allow offline exports at any time. Pink permits a monthly export only.']
    ],
    expected:[/Blue/i,/360/,/380|80/,/four|4/,/monthly/i]
  }
]

for (let i=0;i<tasks.length;i++) {
  const t=tasks[i]
  if (scale==='long') {
    for (const [i,doc] of t.docs.entries()) {
      // Deliberately irrelevant archival notes test compression, not web browsing.
      const notes=Array.from({length:24},(_,k)=>'Archived memo '+(i*30+k)+': previous-quarter filing was moved to cabinet '+(k%5+1)+'. Obsolete records have no bearing on current terms.')
      notes.splice(4+7*i,0,'Current record: '+doc[2])
      doc[2]=notes.join('\n')
    }
  }
  const question=t.query+' First line exactly "Decision = NAME" where NAME is your selected option. Include total price and a brief reason for ruling out each alternative. Cite the record IDs for each fact. At most 95 words.'
  const pack=t.docs.map(([id,topic,body])=>id+' '+topic+' — '+body).join('\n')
  const variants=['single','split','open']
  for(const variant of [...variants.slice(i),...variants.slice(0,i)]) {
    const started=performance.now()
    let input=0,output=0,complete=true,sumMs=0,requests=0
    async function ask({system,messages},cap=420) {
      const effort=depth==='mixed'?(cap===250?'low':'high'):depth
      const r=await run({provider,system,messages,depth:effort,cap:effort==='high'?Number(ceiling):cap})
      input+=r.input; output+=r.output; complete&&=r.complete; sumMs+=r.latency; requests++
      return r
    }
    let final
    if(variant==='single') {
      final=agent({op:'prepare',messages:[{role:'user',content:question+'\n\nRecords\n'+pack}],research:true,depth:depth==='mixed'?'high':depth})
    } else {
      const jobs=agent({op:'research',query:question,parallelism:3,...(variant==='split'?{topics:t.docs.map(d=>d[1])}:{})}).jobs
      const reports=await Promise.all(jobs.map(async (job,i)=>{
        const source=variant==='split' ? t.docs[i][0]+' '+t.docs[i][2] : pack
        job.messages[0].content+='\n\nOnly use the records below. Report key facts with record IDs in at most 50 words.\n'+source
        const answer=await ask(job,250)
        const sources=variant==='split'?[t.docs[i][0]]:t.docs.map(d=>d[0]).filter(id=>answer.text.includes(id))
        return {id:job.id,text:answer.text,failed:!answer.complete,...(depth==='mixed'?{sources}:{})}
      }))
      final=agent({op:'merge',query:question,reports})
    }
    const r=await ask(final)
    const text=r.complete?r.text:''
    const checks=t.expected.map(pattern=>Number(pattern.test(text)))
    const decision=Number(t.expected[0].test(text.slice(0,55)))
    const cited=t.docs.filter(d=>text.includes(d[0])).length
    console.log(JSON.stringify({id:t.id,model:r.model,variant,depth,scale,ceiling:Number(ceiling),complete,requests,input,output,
      parentInput:r.input,cited,decision,checks,sumMs,elapsed:Math.round(performance.now()-started)}))
  }
}
