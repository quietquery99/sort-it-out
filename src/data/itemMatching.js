import { matchesDonation } from './donate'

const itemIndex = new WeakMap()
const dictionaries = new WeakMap()
// Only collapse unambiguous aliases. A canonical name wins over an alias.
export function canonicalName(items, phrase) {
  if (!dictionaries.has(items)) {
    const names = new Map()
    for (const item of items) for (const alias of item.aliases || []) {
      const key = normalize(alias)
      names.set(key,names.has(key) && names.get(key)!==item.name ? null : item.name)
    }
    for (const item of items) names.set(normalize(item.name),item.name)
    dictionaries.set(items,names)
  }
  return phrase && dictionaries.get(items).get(normalize(phrase)) || phrase
}
const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()
export function searchItems(items, query) {
  const { text: phrase, method } = searchIntent(query)
  if (phrase.toLowerCase() === 'sharps') return items.filter(i => i.id === 'household-sharps')
  if (phrase.toLowerCase() === 'medication') return items.filter(i => /medication$/i.test(i.name))
  if (phrase && !normalize(phrase)) return []
  const terms = normalize(phrase).split(' ').filter(Boolean)
  return items.filter(item => {
    const text = normalize([item.name, ...item.aliases, item.category, item.subcategory].join(' '))
    return (!method || item.methods?.includes(method)) && (terms.every(term => text.includes(term)) ||
      Boolean(item.donation && matchesDonation(item.donation, phrase)))
  })
}

// Singularize common item names so a question about "guitars" can find "Guitar".
function itemWords(value) {
  return normalize(value).split(' ').map(word => {
    if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y'
    if (/(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2)
    if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1)
    return word
  })
}

const questionWords = new Set('a an my the old it of in to after how where should i dispose disposal get rid can be been after finishing directly throw thrown away bin trash this do with what can could would donate donated repair repaired recycle recycled compost or and disposable me please near is are for take some'.split(' '))
const choices = options => ({ item: options.length === 1 ? options[0] : null, options })
const hasPhrase = (text, phrase) => (' ' + text + ' ').includes(' ' + phrase + ' ')

// A question can request one route. General disposal questions and comparisons stay open-ended.
const methodPhrases = [
  ['donate', /\b(donat(?:e|ed|ing|ions?)|give away)\b/],
  ['recycle', /\b(recycl(?:e|ed|ing|able)|recycling bin)\b/],
  ['take-back', /\b(take[ -]?back|in[ -]store drop[ -]?off|return (?:it |them )?to (?:the |a )?(?:manufacturer|store|retailer))\b/],
  ['disposal', /\b(regular trash|household trash|(?:the |in )garbage|in (?:the |my )?trash|(?:dsny )?special waste drop[ -]?off|safe disposal event)\b/],
  ['compost', /\bcompost(?:ed|ing|able)?\b/],
  ['collection', /\b(pick[ -]?up|pick (?:it|them) up|picked up|collect(?:ed)?|curbside collection|schedule (?:an? )?(?:appointment|collection))\b/],
  ['repair', /\b(repair(?:ed|ing|able)?|fix(?:ed|ing)?)\b/],
  ['reuse', /\b(reus(?:e|ed|ing)|resell(?:ing)?|resold|sell|selling)\b/],
]

function englishMethod(query) {
  const text = query.toLowerCase().replace(/[’']/g, '')
  if (/\b(not|never|cannot|cant|couldnt|dont|doesnt|wont|shouldnt|without|unable|instead of|no longer)\b/.test(text)) return ''
  const hits = methodPhrases.filter(([, pattern]) => pattern.test(text))
  return hits.length === 1 ? hits[0][0] : ''
}

export const translatedNames = [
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
function recognizedMethod(q) {
  const matches = intent.filter(([re]) => re.test(q)).map(([, method]) => method)
  if (matches.includes('take-back')) return 'take-back'
  return englishMethod(q) || (matches.length === 1 ? matches[0] : '')
}

const synonyms = [
  [/\b(?:organics? collection|curbside compost(?:ing)?)\b/gi, 'compost'],
  [/\bPCs?\b/gi,'computer'],
  [/\b(?:old |used )?(computers?|laptops?|sofas?|clothes|clothing)\b/gi, '$1'],
  [/台式电脑|台式電腦/gi, 'desktop computer'],
  [/\b(?:iphones?(?:\s*\d+(?:\s*(?:pro|max|plus))*)?|smartphones?|cell ?phones?)\b|手机|手機/gi, 'mobile phone'],
  [/\b(?:macbooks?(?: air| pro)?|notebook computers?)\b|笔记本电脑|筆記型電腦/gi, 'laptop'],
  [/\b(?:clothes|garments?)\b|衣服|衣物/gi, 'clothing'],
  [/\b(?:bikes?|bicycles)\b(?!\s+batter)/gi, 'bicycle'],
  [/\b(?:couches|couch|sofas)\b|沙发/gi, 'sofa'],
  [/\b(?:syringes?|lancets?|needles?)\b|针头|注射器|采血针/gi, 'sharps'],
  [/\b(?:medicines?|medications?|meds)\b|药品|药物/gi, 'medication'],
]
export function searchIntent(input) {
  let text = (input || '').trim()
  for (const [re, word] of synonyms) text = text.replace(re, ' ' + word + ' ')
  text = text.replace(/(?:我的|旧|舊)?(?:电脑|電腦)/g,' computer ')
    .replace(/^(我的|旧|舊|我的旧)\s*(?=[a-z])/i,'').replace(/怎么处理[？?]?$/,'')
    .trim().replace(/\s+/g, ' ')
  const method = recognizedMethod(text)
  if (method === 'compost' && /^compost$/i.test(text)) return { text: '', method }
  // Residents often call a take-back request "recycling". Never send these
  // items to a general recycling site or confuse a pharmacy with a sharps bin.
  const medical = /\b(sharps|medication)\b/i.exec(text)?.[1].toLowerCase()
  if (medical && (!method || method==='recycle' || method==='take-back') && !/\b(bin|trash|curbside|not|never)\b|垃圾桶|不能/i.test(text)) {
    return {text:medical,method:method ? 'take-back' : ''}
  }
  const translated = intent.find(([re,key])=>key===method && re.test(text))?.[0]
  for (const [pattern, name] of translatedNames) if (pattern.test(text)) text=text.replace(pattern,' '+name+' ').trim()
  const pattern = methodPhrases.find(([key]) => key === method)?.[1]
  if (pattern && !/\b(recycling bin|compost bin|recycling center|repair caf|pickup truck)\b/i.test(text)) {
    const rest = text.toLowerCase().replace(translated || pattern, ' ').replace(/\s+/g, ' ').trim()
    if (rest && /[a-z0-9]/i.test(rest)) return {text:rest.replace(/^(?:where|how) (?:do|can|should) i (?:my |an? )?/, '').replace(/\?$/,''),method}
  }
  return { text, method: '' }
}

export const requestedMethodFor = query => searchIntent(query).method || recognizedMethod(query)

export function matchItems(query, items) {
  query = searchIntent(query).text
  const phrase = itemWords(query).join(' ')
  if (phrase.length < 2) return { options: [] }
  if (!itemIndex.has(items)) itemIndex.set(items,items.map(item => ({ item,
    names:[item.name, ...item.aliases].map(name => itemWords(name).join(' ')) })))
  const labels = itemIndex.get(items)
  const exact = labels.filter(({ names }) => names.includes(phrase))
  if (exact.length) return choices(exact.map(hit => hit.item))

  const question = phrase.replace(/^(?:(?:where|how|what) )?can (?!of )/, '')
  const hits = labels.flatMap(({ item, names }) => names
    .filter(name => name && hasPhrase(question, name))
    .map(name => ({ item, name })))
  if (hits.length) {
    // "Baby clothing" is more specific than "clothing" within the same question.
    const specific = hits.filter(hit => !hits.some(other => other.name !== hit.name && hasPhrase(other.name, hit.name)))
    return choices([...new Set(specific.map(hit => hit.item))])
  }

  const terms = itemWords(query).filter(word => word.length > 1 && !questionWords.has(word))
  if (!terms.length) return { options: [] }
  const matchesWords = (names, words) => words.every(word => names.some(name => hasPhrase(name, word)))
  if (terms.includes('cup')) {
    const material = terms.find(word => ['paper', 'plastic', 'foam', 'styrofoam'].includes(word))
    const cups = labels.filter(({ names }) => names.some(name =>
      name.endsWith(' cup') && (!material || hasPhrase(name, material === 'styrofoam' ? 'foam' : material))))
    if (cups.length) return choices(cups.map(hit => hit.item))
  }
  if (terms.length === 1 && terms[0] === 'computer') {
    const computers = labels.filter(({ names }) => names.some(name => name.endsWith(' computer')))
    if (computers.length) return choices(computers.map(hit => hit.item))
  }
  const partial = labels.filter(({ names }) => matchesWords(names, terms))
  if (partial.length) return choices(partial.map(hit => hit.item))

  // Battery chemistry, cup material and computer type affect the answer. Ask residents to pick.
  const broad = ['battery', 'computer'].find(word => terms.includes(word))
  if (broad) return choices(labels.filter(({ names }) => matchesWords(names, [broad])).map(hit => hit.item))
  const keywords = normalize(query).split(' ').filter(word => !questionWords.has(word)).join(' ')
  return choices(keywords ? items.filter(item => item.donation && matchesDonation(item.donation, keywords)) : [])
}

// Autocomplete: items whose name or other names contain what was typed, best matches first.
export function suggestItems(items, query, limit = 6) {
  const text = normalize(searchIntent(query).text)
  if (!text) return []
  const scored = []
  for (const item of items) {
    const names = [item.name, ...(item.aliases || [])].map(normalize)
    let best = Infinity
    names.forEach((name, i) => {
      const alias = i > 0 ? 1 : 0
      if (name.startsWith(text)) best = Math.min(best, 0 + alias)
      else if ((' ' + name).includes(' ' + text)) best = Math.min(best, 2 + alias)
      else if (name.includes(text)) best = Math.min(best, 4 + alias)
    })
    if (text.length > 1 && best === Infinity && item.donation && matchesDonation(item.donation, query)) best = 6
    if (best < Infinity) scored.push([best, item])
  }
  const prefixOnly = text.length === 1 && scored.some(([score]) => score < 4)
  return scored.filter(([score]) => !prefixOnly || score < 4)
    .sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map(([, item]) => item)
}
