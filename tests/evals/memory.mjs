// Offline synthetic retrieval probe. Run against the CLI built from this SDK.
import {execFileSync} from 'node:child_process'
const [cli]=process.argv.slice(2)
if (!cli) throw Error('Usage: node memory.mjs CLI')
const fixtures=[
  ['What is the gate for Project Cedar?', ['Project Cedar uses gate 3.', 'Project Birch uses gate 1.', 'The hotel exit is gate 5.'], [0]],
  ['Where is my train to Osaka?', ['Train to Osaka leaves from track 9.', 'Train to Kobe leaves from track 4.'], [0]],
  ['What hotel did I book for Berlin?', ['Hotel for Paris is Belle.', 'Dinner downtown.'], []],
  ['Which channel for Orchid?', ['Use the orchid channel O-5.', 'Use the lily channel L-9.'], [0]],
  ['What time is lunch?', ['Lunch is at 12.', 'Dinner is at 7.'], [0]],
  ['Retrieve invoice 718.', ['Invoice 712 was settled.', 'Invoice 718 is due.'], [1]],
  ['Where do we meet for the Olive workshop?', ['The Olive workshop meets at the west gate.', 'The Rose workshop meets on the hill.'], [0]],
  ['Which pen did I order?', ['I ordered a black pen.', 'My dog is named Rover.'], [0]],
  ['朝霧企画の集合場所はどこですか。', ['朝霧企画の集合場所は桜橋南口です。','夕霧企画の集合場所は大川駅西口です。'], [0]],
  ['京都で泊まる旅館の名前は？', ['京都で泊まる旅館は青葉荘。','奈良で泊まる旅館は白山荘。'], [0]],
  ['明日の打ち合わせ会場は？', ['明日の打ち合わせ会場は北館。','昨日の打ち合わせ会場は西館。'], [0]],
  ['白桦项目怎么安排？', ['白桦项目周二上线。','松树项目周五开会。'], [0]],
  ['明天会议在哪儿？', ['明天会议地点是中庭。','今天会议地点是北门。'], [0]],
  ['我首选的编辑器是什么？', ['首选的编辑器是 Emacs。','我用过其他编辑器。'], [0]],
  ['上次买的咖啡叫什么？', ['上次买的咖啡是耶加雪菲。','上次买的香蕉很甜。'], [0]],
  ['请帮我写一首诗。', ['项目明天结束。','公园散步。'], []]
]
for (const mode of ['broad','balanced','precise']) {
  const requests=fixtures.map(([query,docs])=>JSON.stringify({op:'retrieve',memory_mode:mode,query,
    memories:docs.map((text,i)=>({id:String(i),text}))}))
  const output=execFileSync(cli,{input:requests.join('\n')+'\n',encoding:'utf8'}).trim().split('\n').map(JSON.parse)
  let hits=0,selected=0,expected=0,exact=0
  const misses=[]
  for(let i=0;i<fixtures.length;++i){
    const target=fixtures[i][2], got=output[i].used_memories.map(Number)
    hits+=got.filter(id=>target.includes(id)).length
    selected+=got.length; expected+=target.length
    if(JSON.stringify(got)===JSON.stringify(target)) exact++
    else misses.push(i+1)
  }
  console.log(JSON.stringify({mode,queries:fixtures.length,hits,selected,expected,exact,misses}))
}
