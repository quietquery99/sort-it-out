import { matchItems, requestedMethodFor } from '../data/itemMatching'

const terms = [
  [/台式(?:机|电脑)|桌上型電腦|桌機|臺式電腦/, 'Desktop computer'],
  [/笔记本电脑|筆記型電腦|手提电脑|笔电|筆電/, 'Laptop'], [/手机|手機/, 'Mobile phone'],
  [/锂离子电池|锂电池/, 'Lithium-ion battery'], [/充电电池|可充电池/, 'Rechargeable battery'],
  [/碱性电池/, 'Alkaline battery'], [/纽扣电池/, 'Button-cell battery'],
  [/披萨盒|比萨盒/, 'Pizza box'], [/塑料瓶/, 'Plastic bottle'], [/玻璃瓶/, 'Glass bottle'],
  [/沙发/, 'Sofa'], [/冰箱/, 'Refrigerator'], [/轮椅/, 'Wheelchair'],
]
const intent = [
  [/捐|送人|\bdonar(?:lo|la)?\b|\bdonner\b|пожертвовать/i, 'donate'],
  [/维修|修理|修好|\breparar\b|\bréparer\b|ремонт/i, 'repair'], [/堆肥|\bcompostar\b/i, 'compost'],
  [/厂商回收|厂家回收|制造商回收|以旧换新/, 'take-back'], [/\bSAFE\b.*(?:活动|event)/i, 'disposal'],
  [/回收|\breciclar(?:lo|la)?\b|\brecycler\b|переработ/i, 'recycle'], [/转卖|二手/, 'reuse'], [/垃圾桶|扔进垃圾/, 'disposal'],
]
export function sortyMethod(q) {
  const matches = intent.filter(([re]) => re.test(q)).map(([, method]) => method)
  if (matches.includes('take-back')) return 'take-back'
  return requestedMethodFor(q) || (matches.length === 1 ? matches[0] : '')
}
export const wantsPlaces = q => /\b(where|closest|near(?:by|est)?|locations?|drop[ -]?off|places?|sites?|directions?|take it|bring it|local)\b|附近|地点|哪里|哪儿|去哪|最近|地址|回收点|d[oó]nde|cerca de|où |где|куда|どこ|어디|কোথায়|أين/i.test(q)
export const stripZip = q => q.replace(/(?:\b(?:near|in|at|zip(?: code)?)\s+)?\b\d{5}(?:-\d{4})?\b/gi, ' ').trim()

// Accept short requests for steps only when the whole question is about
// the process. A new item name should still trigger a fresh catalog lookup.
function processFollowUp(q) {
  if (q.length > 96) return false
  const zh = q.replace(/我想|我需要|想要|想|知道|了解|听听|能不能|能否|可以|请问|请|帮我|告诉我|介绍|讲讲|说说|说一下|看看|那|一下|怎么|如何|怎样|具体|详细|的|要做什么|[吗呢吧呀啊？?！!。，、\s]/g, '')
  if (/^(?:(?:电子(?:产品)?|厂商|厂家)?回收|捐赠?|维修|修理|转卖|堆肥|SAFE(?:回收)?活动|其他|所有|全部|还有哪些|还有)?(?:处理)?(?:流程|步骤|手续|方法|操作|选项|选择|方式|途径)?$/i.test(zh) && zh) return true
  return /^(?:(?:what|how) about |(?:can you |could you )?(?:show me|tell me|explain|walk me through) (?:more about |about )?|i (?:need|want)(?: to know)? )?(?:the )?(?:donat(?:e|ing|ion)|recycl(?:e|ing)|repair|take[ -]back|compost(?:ing)?|SAFE(?: disposal)? event|(?:all |other )?(?:steps|options|methods))(?: (?:steps|process|details|please))?[?.! ]*$/i.test(q)
}

export function guideMatches(items, question, previous) {
  const q = stripZip(question)
  const exact = items.find(i => i.name.toLowerCase() === q.toLowerCase())
  if (exact) return [exact]
  if (/\b(?:laptop|phone|tablet|notebook)(?:'s)? batter(?:y|ies)\b|(?:笔记本电脑|手机|平板)的?电池/i.test(q)) {
    return items.filter(i => ['Rechargeable battery', 'Lithium-ion battery'].includes(i.name))
  }
  if (/^(?:旧的?|废旧|用过的)?电池/.test(q)) return items.filter(i => i.name.endsWith(' battery'))
  const chinese = terms.filter(([re]) => re.test(q)).map(([, name]) => items.find(i => i.name === name)).filter(Boolean)
  if (chinese.length) return chinese
  if (/(?:电脑|電腦)(?:显示器|屏幕|螢幕)/.test(q)) return items.filter(i => i.name === 'Computer monitor')
  if (/(?:电脑|電腦|计算机|計算機)(?![的]?(?:电池|電池|键盘|鼠标|配件))/.test(q)) {
    return items.filter(i => ['Laptop', 'Desktop computer'].includes(i.name))
  }
  const { options } = matchItems(q.replace(/\bPCs?\b/ig, 'computer'), items)
  if (options.length) return options
  // Carry only an established item across short follow-ups. New nouns take
  // precedence, and longer/ambiguous references go through the catalog matcher.
  if (previous && (!q
      || processFollowUp(q)
      || /^[¿¡]?(?:d[oó]nde|d[oó]nde (?:lo|la) (?:llevo|dono|reciclo)|(?:y )?(?:puedo )?(?:donar|reciclar|reparar)(?:lo|la)|où (?:le|la) (?:recycler|donner)|где|куда)[?!. ]*$/i.test(q)
      || /^(?:where|why|how|near me|nearby|anywhere nearby|what about (?:recycling|donation|repair)|how far|in the (?:trash|blue bin)|is it free|[哪里哪儿附近呢吗？]+)[?.! ]*$/i.test(q)
      || /\b(it|them|those|this|that|these|its)\b/i.test(q) && !/\b(instead|another|other)\b/i.test(q)
      || /^(?:有没有|有|请问)?(?:这儿|这里)?附近的?(?:回收点|地点|捐赠点|投放点|地址)?[吗呢？?]*$/.test(q)
      || /^(?:可以|能|怎么|那|它|这个|哪里|去哪|附近|要不要|如何|需要)(?:可以|能|怎么|把它|它|去|能不能|的|做|要|再|不|直接|就近|先){0,3}(?:捐赠|回收|送到哪里|准备|处理|投放|修理|维修|堆肥|去哪|哪里|附近)[吗呢？?]*$/.test(q))) {
    return [previous]
  }
  return []
}
