import { guideItems, methods } from '../data/disposal'
import { guideOptions, optionDescription } from './guideOptions'

export const labels = Object.fromEntries(methods.map(m=>[m.id,m.label]))
function sample(values,n) {
  const array = [...values]
  for (let i=0;i<Math.min(array.length,n);i++) {
    const j = i+Math.floor(Math.random()*(array.length-i))
    ;[array[i],array[j]] = [array[j],array[i]]
  }
  return array.slice(0,n)
}

export function question(item) {
  const options = guideOptions(item).filter(o=>o.method && item.methods.includes(o.method) && o.rule?.status!=='prohibited')
  const [route] = sample(options,1)
  if (!route) return null
  const answer = route.method
  const decoys = Object.keys(labels).filter(id=>!item.methods.includes(id))
  const tip = optionDescription(route) || route.rule?.details?.Preparation || 'Check the preparation steps in the guide.'
  const condition = route.rule?.details?.Restrictions || route.rule?.details?.Conditions || route.donation?.caution
  return {item,answer,title:route.title,tip,condition,options:sample([answer,...sample(decoys,3)],4)}
}

export const makeRound = () => sample(guideItems,6).map(question)
