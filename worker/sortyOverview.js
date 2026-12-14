import { guideOptions, optionDescription, optionFacts } from '../src/lib/guideOptions'

const titles = {
  'Request ecycleNYC through your building': '楼宇电子废品收运',
  'Check Apple recycling': 'Apple 设备回收',
  'Recycle at uBreakiFix': 'uBreakiFix 门店回收',
  'Request Housing Works furniture pickup': 'Housing Works 家具取件',
  'Request building textile collection': '楼宇旧衣收运',
  'Request a Patagonia repair': 'Patagonia 衣物维修',
  'Sharps drop-off': '家用锐器收集点',
  'Electronics Recycling': '电子产品回收', Donate: '捐赠', 'Manufacturer Take-Back': '厂商回收',
  'SAFE Disposal Event': 'SAFE 回收活动', Repair: '维修', 'Special Waste Drop-Off': '特殊废物投放点',
  'In-store drop-off': '门店回收', 'Regular Trash': '普通垃圾', 'MGP Recycling': '金属、玻璃和塑料回收',
  'Retailer Take-Back': '零售商回收', 'Appointment-Based Collection': '预约收运', 'Private Collection': '私人收运',
  'Bulk Collection': '大件垃圾收运', 'Donation restrictions': '捐赠限制', 'Paper Recycling': '纸类回收',
  Resell: '转卖', 'Curbside Composting': '路边堆肥收集', 'Compost Drop-Off · Smart Composting Bins': '智能堆肥箱',
  'Compost Drop-Off': '堆肥投放点', 'Permitted Compost Facility': '获许可的堆肥设施',
  'E-bike battery drop-off': '电动自行车电池回收点', 'Textile Recycling': '纺织品回收',
  'Recycle unused fabric scraps': '未使用布料边角回收', 'Report for Removal': '申请清运',
  'Donate a small sofa': '小沙发捐赠', 'Donate a new sofa': '全新沙发捐赠', 'Specialized Recycling': '专业回收',
  'Medication Take-Back': '药品回收', 'Thermostat take-back': '温控器回收',
}

// Keep the important preparation and eligibility distinctions intact in Chinese.
const computerNotes = {
  'Request ecycleNYC through your building': '有至少 10 户的公寓楼可请物业申请，在楼内集中收运。',
  'Check Apple recycling': '先核对型号和回收资格，交机前备份并抹掉个人数据。',
  'Recycle at uBreakiFix': '两家门店列明可回收笔记本和手机，请先确认型号及损坏情况。',
  'Request building textile collection': '请向物业确认是否有 refashionNYC 收集箱和取件服务。',
  'Request a Patagonia repair': '仅适用于洗净的 Patagonia 品牌衣物，先查询寄修条件及运费。',
  'Electronics Recycling': '送去电子废弃物回收点。出发前先确认对方接收你的机型。',
  Donate: '电脑还能用的话，先问接收方是否需要。捐前退出账号、清除个人数据，配好电源。',
  'Manufacturer Take-Back': '查一下电脑品牌的旧机回收计划，确认是否接收这款电脑。',
  'SAFE Disposal Event': '纽约市居民还可以参加市环卫局的 SAFE 活动，先确认当场接收哪些设备。',
  Repair: '先备份数据、取下配件，再请维修店评估故障并确认报价。',
}

const sofaNotes = {
  'Request Housing Works furniture pickup': '至少五件状况极好的家具，需提交照片审核并付费。破损或有污渍的沙发不符合条件。',
  'Donate a small sofa': 'Ruth’s Refuge 接收状况良好的小沙发。软包沙发须来自无烟、无宠物的家庭，先发照片和尺寸，获批后再预约送达。',
  'Donate a new sofa': 'Big Reuse 的 Gowanus 门店只接收完好、干净的全新沙发。旧沙发不符合条件。',
  'Bulk Collection': '主要是金属或塑料的沙发在回收日放到路边，其他沙发在只收普通垃圾的日子放出。能拆的话先拆开。',
}

function factsFor(option) {
  const status = option.rule?.status || option.donation?.eligibility_display_key
  const facts = optionFacts(option).map(([key, value]) => key + ': ' + value).join(' ')
  return [option.title, status, optionDescription(option), facts].filter(Boolean).join(' | ')
}

// Only combine identical rules across devices. Distinct programs with the
// same title, even on the same item, must still be shown separately.
export function routesFor(items, method, q) {
  const routes = []
  for (const item of items) {
    for (const option of guideOptions(item, method, q)) {
      const facts = factsFor(option)
      const shared = routes.find(r => r.facts === facts && !r.items.includes(item))
      if (shared) {
        shared.items.push(item)
        continue
      }
      const restricted = option.rule?.status === 'prohibited' || option.donation?.eligibility_display_key === 'not_standard'
      const key = option.title.toUpperCase().replace(/[^A-Z0-9]+/g, '_')
      const count = routes.filter(r => r.option.title === option.title).length
      routes.push({ option, facts, items: [item], restricted, key: count ? key + '_' + (count + 1) : key })
    }
  }
  return routes
}

export const overviewPrompt = `Help the resident decide based on the item's condition. Start with one short sentence naming the item and what matters for the decision. If bins are prohibited, just name the item and prohibited bins in this sentence. Leave the list of options to the records below. Then summarize each guide record exactly once. Each record has a unique uppercase KEY. Use one line per record, with this exact format:
KEY|short translated method name|one concrete sentence about the conditions, preparation or restrictions for this method
Copy each KEY unchanged. Use facts from the same record only. Keep all the steps for one method on one line. For prohibited or not_standard rules explain the restriction, never recommend them. Mention device-specific limits. End with one line starting with ?| asking which available process to walk through. Translate all text except the keys into the reply language. No markdown.`

const clean = s => s?.trim().replace(/\*\*/g, '').trim() || ''

// Gemma supplies wording, never the set of methods, their status or the
// identifiers sent back when a resident asks for the steps.
export function overviewFor(routes, reply, language, group) {
  const lines = new Map()
  const intro = []
  let followUp = ''
  for (const line of reply.split('\n')) {
    const [key, ...fields] = clean(line).split(/[|｜]/).map(clean)
    if (key === '?' || key === '？') followUp = fields.join(' ')
    else if (fields.length >= 2) {
      const name = key.toUpperCase().replace(/^[*-]?\s*\d*[.)]?\s*/, '').replace(/[^A-Z0-9]+/g, '_')
      if (!lines.has(name)) lines.set(name, fields)
    } else if (key && !fields.length && !lines.size) intro.push(clean(line))
  }
  const zh = language === 'zh', en = language === 'en'
  const rows = routes.map(({ option, items, restricted, key }) => {
    const [translated, ...details] = lines.get(key) || []
    let label = zh ? titles[option.title] : en ? option.title : translated
    label ||= option.title
    const scoped = group && items.length === 1
    if (scoped) label += ' (' + (group.labels?.[items[0].id] || items[0].name) + ')'
    let detail = details.join(' ')
    if (!restricted && zh && (option.rule?.operatorService && computerNotes[option.title] || items.every(item => ['Laptop', 'Desktop computer'].includes(item.name)))) {
      detail = computerNotes[option.title] || detail
    } else if (!restricted && items[0].name === 'Sofa') {
      if (zh) detail = sofaNotes[option.title] || detail
      if (en) detail = optionDescription(option)
    }
    if (!detail && !zh) detail = optionDescription(option)
    if (en && option.rule?.status === 'prohibited') {
      label = 'Do not use ' + label
      detail = optionDescription(option)
    }
    if (option.rule?.status === 'prohibited' && zh) {
      label = '禁止投放至' + label
      if (!detail || !/禁|不能|不可|不要|不得|不应|不允许|切勿/.test(detail)) detail = '请使用指南中允许的其他方式。'
    }
    return { id: option.id, method: option.method, label, detail, restricted }
  })
  if (rows.some(row => !row.restricted)) {
    if (zh) followUp = '想了解哪种方式的具体步骤？可以直接点选。'
    if (en) followUp = 'Which option would you like to walk through? Tap it for the steps.'
  } else followUp = ''
  let heading = intro.join(' ')
  if (zh && /厂商回收|厂家回收/.test(heading) && !routes.some(r => r.option.title === 'Manufacturer Take-Back')) {
    heading = routes.some(r => r.option.title === 'Regular Trash' && r.restricted)
      && routes.some(r => r.option.title === 'MGP Recycling' && r.restricted)
      ? '这类物品不能放进普通垃圾桶或路边回收桶。' : ''
  }
  if (zh && routes.some(r => r.option.title === 'Electronics Recycling' && /No regular trash or curbside recycling/i.test(r.facts))
      && !/垃圾/.test(heading)) heading += '请勿放进普通垃圾桶或路边回收桶。'
  const answer = [heading, ...rows.map(row => [row.label, row.detail].filter(Boolean).join(zh ? '，' : '. ')), followUp]
    .filter(Boolean).join('\n')
  return { answer, overview: { heading, rows, followUp } }
}
