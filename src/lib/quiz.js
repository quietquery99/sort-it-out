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
  return {item,answer,title:route.label,tip,condition,options:sample([answer,...sample(decoys,3)],4)}
}


// "Select all" questions. Count special programs and drop-offs, not only the curbside recycling bin,
// and keep each answer consistent with the item guide (most of these do not go in a recycling bin).
const recyclable = [
  [
    ['Wine corks', true, 'Natural cork can be ground down for flooring, yoga blocks or shoe soles. Drop corks at a collection program such as ReCORK or a participating wine shop, not your recycling bin.'],
    ['Crayons', true, 'Broken or old wax crayons can be melted down and remade through mail-in programs such as The Crayon Initiative or the National Crayon Recycle Program. They don’t go in your recycling bin.'],
    ['Mattresses', true, 'Mattress recycling programs can reclaim up to 80% of the materials, including steel springs, foam and wood. Ask your retailer about take-back. Otherwise, DSNY collects mattresses as bulk items, sealed in a mattress bag.'],
    ['Foam egg cartons', false, 'Foam can’t be recycled in NYC, so it goes in the trash. Paper egg cartons go in paper recycling, and clean plastic ones in metal, glass & plastic.'],
    ['Mirrors', false, 'Mirror glass has coatings that contaminate recycled glass. Wrap it and put it in the trash. Only glass bottles and jars go in recycling.'],
    ['Packing peanuts', false, 'Foam packing peanuts go in the trash. Some shipping stores reuse clean peanuts, so offer them there first.'],
  ],
  [
    ['Holiday lights & tangled cables', true, 'Copper wires, chargers and string lights go to electronics or scrap-metal drop-offs rather than your recycling bin, where they tangle sorting machines.'],
    ['Cooking oil', true, 'Let it cool, seal it in a container and take it to a collection point or biodiesel program. Never pour it down the drain. If there’s no program nearby, put small amounts in the trash in a sealed container.'],
    ['Styrofoam takeout containers', false, 'Foam isn’t accepted in NYC recycling. Put it in the trash.'],
    ['Window glass', false, 'Window glass melts at a different temperature from bottles and jars, so it can’t be mixed in. Wrap broken panes and put them in the trash.'],
  ],
]
const multiQuestion = items => ({
  type: 'multi', prompt: 'Which of these can be recycled?',
  options: sample(items, items.length).map(([name, ok, why]) => ({ name, ok, why })),
})

// Four guide questions with the two "select all" questions mixed in.
export function makeRound() {
  const round = sample(guideItems, 4).map(question)
  const multis = sample(recyclable, recyclable.length).map(multiQuestion)
  round.splice(1 + Math.floor(Math.random() * 2), 0, multis[0])
  round.splice(4 + Math.floor(Math.random() * 2), 0, multis[1])
  return round
}
