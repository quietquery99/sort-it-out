import { matchesDonation } from './donate'

const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()
export function searchItems(items, query) {
  const terms = normalize(query).split(' ').filter(Boolean)
  return items.filter(item => {
    const text = normalize([item.name, ...item.aliases, item.category, item.subcategory].join(' '))
    return terms.every(term => text.includes(term)) || Boolean(item.donation && matchesDonation(item.donation, query))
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
  ['disposal', /\b(regular trash|household trash|(?:the |in )garbage|in (?:the |my )?trash|special waste drop[ -]?off|safe disposal event)\b/],
  ['compost', /\bcompost(?:ed|ing|able)?\b/],
  ['collection', /\b(pick[ -]?up|pick (?:it|them) up|picked up|collect(?:ed)?|curbside collection|schedule (?:an? )?(?:appointment|collection))\b/],
  ['repair', /\b(repair(?:ed|ing|able)?|fix(?:ed|ing)?)\b/],
  ['reuse', /\b(reus(?:e|ed|ing)|resell(?:ing)?|resold|sell|selling)\b/],
]

export function requestedMethodFor(query) {
  const text = query.toLowerCase().replace(/[’']/g, '')
  if (/\b(not|never|cannot|cant|couldnt|dont|doesnt|wont|shouldnt|without|unable|instead of|no longer)\b/.test(text)) return ''
  const hits = methodPhrases.filter(([, pattern]) => pattern.test(text))
  return hits.length === 1 ? hits[0][0] : ''
}

export function matchItems(query, items) {
  const phrase = itemWords(query).join(' ')
  if (phrase.length < 2) return { options: [] }
  const labels = items.map(item => ({ item, names: [item.name, ...item.aliases].map(name => itemWords(name).join(' ')) }))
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
  const text = normalize(query)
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
