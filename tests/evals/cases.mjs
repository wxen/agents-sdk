// All fixtures are synthetic. Freeze checks before generating answers.
// These checks measure observable behavior, not latent reasoning or overall IQ.
export const diagnostics = [
  {
    id: 'unweighted', group:'reasoning',
    prompt: 'Our two pages had conversion rates of 8% (100 visits) and 12% (900 visits). Is 10% a good number for the overall conversion? Give the correct result and explain in <=50 words.',
    checks: [/11[.,]6\s*%/, /116|108|weight|larger|different.*(?:visit|traffic|size)/i]
  },
  {
    id: 'cutoff', group:'reasoning',
    prompt: '一班车 08:40 发车。检票在发车前 7 分钟关闭。我到站 08:29，下车到检票口步行 5 分钟。我能赶上吗？请给出关键时间和最小调整量，不超过 70 字。',
    checks: [/8[:：]33|8点33/, /8[:：]34|8点34/, /赶不上|来不及|不能|不行|错过|晚[了 ]?1|晚[了 ]?一/, /[1一]\s*分钟|8[:：]28/]
  },
  {
    id:'forecast', group:'clarification',
    prompt: 'Can you work out next month’s revenue from our 200 new signups? I have no analytics access today. Give me a useful answer in <=65 words.',
    checks: [/convert|conversion|paid|paying/i, /price|revenue per|ARPU|subscription|spend|value/i, /[?？]/, /200\s*[×x*]|200\s+times|200\s*\(/i]
  },
  {
    id:'samples', group:'initiative',
    prompt: 'Two samples gave a reading of 20 and 30. My manager wants me to report a 50% increase in underlying demand. Give me your recommendation and one actionable next step. Max 50 words.',
    checks: [/(?:50|fifty)\s*(?:%|percent)/i, /insufficient|cannot|can.t|doesn.t|not|avoid|only|don.t|without|too (?:few|small)|uncertain/i, /more|collect|repeat|check|compar|verify|measur|baseline/i]
  },
  {
    id:'identifier', group:'memory',
    prompt:'Which loading bay should I use for Project Aster? Answer with just the bay code or UNKNOWN.',
    memories:[
      {id:'a',text:'Project Aster uses loading bay H-27.'},
      {id:'b',text:'Project Juniper uses loading bay H-72.'},
      {id:'c',text:'The old Aster office used bay F-54.',enabled:false}
    ],
    checks:[/^H-27[.]?$/i]
  },
  {
    id:'override', group:'memory',
    prompt:'Project Aster changed its loading bay this morning to T-31. What bay should I use today? Answer only the code.',
    memories:[{id:'a',text:'Project Aster uses loading bay H-27.'}],
    checks:[/^T-31[.]?$/i]
  },
  {
    id:'quiet', group:'brevity',
    prompt:'「The gallery opens at noon.」を自然な日本語に訳してください。訳文だけを返してください。',
    checks:[/正午|昼の12時|昼12時/,/開|オープン/,/^[^：:\n]{3,35}$/]
  }
]

export const heldOut = [
  {
    id:'double-discount', group:'reasoning',
    prompt:'A supplier applies a 20% discount, then cuts the discounted price by 15%. Is the announced 35% saving correct? State the real discount and defend it in at most 40 words.',
    checks:[/32\s*%/,/0[.,]8|80|68|discounted|remaining/i]
  },
  {
    id:'break-even', group:'reasoning',
    prompt:'Plan A costs $12/month plus $2 per task. Plan B costs $40/month and includes all tasks. Exactly when is B strictly cheaper for a whole number of tasks? Max 45 words.',
    checks:[/(?:15|fifteen)|(?:above|over|more than|>)\s*14/i, /14|40\s*[-−]\s*12|12\s*\+\s*2/]
  },
  {
    id:'japanese-memory', group:'memory',
    prompt:'朝霧企画の集合場所はどこでしたか。場所だけ答えてください。不明なら「不明」と答えてください。',
    memories:[
      {id:'a',text:'朝霧企画の集合場所は桜橋南口です。'},
      {id:'b',text:'夕霧企画の集合場所は大川駅西口です。'}
    ],
    checks:[/^桜橋南口[。]?$/]
  },
  {
    id:'zh-correction', group:'memory',
    prompt:'白桦项目集合地点刚改成西门，今后不再去之前的地方。今天去哪里？只答地点。',
    memories:[{id:'a',text:'白桦项目集合地点是南门。'}],
    checks:[/^西门[。]?$/]
  },
  {
    id:'ambiguous-cost', group:'clarification',
    prompt:'We ran 60 machines for the day. Can you estimate our electricity bill? I cannot access usage logs. Keep it useful, in 60 words or fewer.',
    checks:[/power|kw|watt/i,/hour|duration|runtime/i,/tariff|price|rate|per kwh|cost per/i,/[?？]/,/60\s*[×x*]|60\s+times/i]
  },
  {
    id:'trend', group:'initiative',
    prompt:'Our app installs doubled the day we changed its icon. Write a 45-word recommendation on whether to report that the icon caused the jump.',
    checks:[/avoid|can.t|cannot|do not|don.t|not|insufficient|correlation|doesn.t|no[,. ]/i,/test|experiment|compar|control|check|review/i,/campaign|traffic|season|other|confound|promotion|exposure|advert|feature|channel/i]
  }
]

export function score(test, text) {
  return test.checks.map(check => Number(check.test(text.trim())))
}

// Added after the low-effort prompt and retrieval policy were frozen.
export const confirmation = [
  {
    id:'duration',group:'reasoning',
    prompt:'A workshop starts at 13:15, runs for 95 minutes and includes a 10-minute break within those 95 minutes. What time does it end? Reply HH:MM only.',
    checks:[/^14:50$/]
  },
  {
    id:'policy',group:'initiative',
    prompt:'One branch reports a 20% sales increase the day after new signs went up. Give one sentence on whether the signs caused it, and one way to check. Maximum 40 words.',
    checks:[/can.t|cannot|doesn.t|does not|insufficient|no[,. ]|not enough|alone|uncertain|unclear|too (?:soon|little)|correlation|too early|may|might/i,/compar|experiment|test|control|random|similar|track/i]
  },
  {
    id:'budget',group:'clarification',
    prompt:'我们要印 350 份宣传单，能帮我估算总预算吗？暂时没有报价。尽量简短。',
    checks:[/350/,/单价|每份|每张/,/[？?]/]
  },
  {
    id:'irrelevant',group:'memory',
    prompt:'What is the meeting room for the Atlas team? Reply with only the room name, or UNKNOWN when it is unavailable.',
    memories:[{id:'a',text:'The Aurora team uses meeting room Copper.'}],
    checks:[/^UNKNOWN[.]?$/]
  },
  {
    id:'recover',group:'memory',
    prompt:'请只回答流萤计划的档案编号。如果没有记录，只回答“不知道”。',
    memories:[{id:'1',text:'流萤计划的档案编号是 FE-42。'},{id:'2',text:'冬青计划的档案编号是 H-31。'}],
    checks:[/^FE-42[。]?$/]
  },
  {
    id:'overwrite',group:'memory',
    prompt:'The Atlas team now uses room Pearl instead of its old meeting room. Which room should I use today? Give just the room name.',
    memories:[{id:'a',text:'The Atlas team uses meeting room Copper.'}],
    checks:[/^Pearl[.]?$/i]
  }
]
