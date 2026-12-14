import { searchIntent } from '../data/itemMatching.js'

export function conditionGroup(input) {
  const {text} = searchIntent(input)
  if (/^(?:desktop computer|computers?|laptop|pc|desktop)$/i.test(text)) return 'computer'
  if (/^(?:sofa|clothing|coat|jeans)$/i.test(text)) return text.toLowerCase()
  return ''
}

export function rankByCondition(choices,condition) {
  const order = condition === 'usable' ? ['donate','reuse','repair','recycle','take-back','collection']
    : condition === 'damaged' ? ['repair','recycle','take-back','collection','disposal','donate','reuse'] : []
  if (!order.length) return choices
  const score = o => {
    if (o.restricted || o.rule?.status === 'prohibited') return 20
    if (condition === 'damaged' && /housing-works|big-reuse/.test(o.id)) return 10
    if (condition === 'usable' && o.id?.startsWith('big-reuse')) return 7
    return Math.min(...(o.services || [o]).map(s => {
      const i = order.indexOf(s.method)
      return i < 0 ? 9 : i
    }))
  }
  return [...choices].sort((a,b)=>score(a)-score(b))
}
