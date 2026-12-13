// A chain policy and a statewide partner list are different levels of evidence.
// An address in a store directory alone does not establish a recycling service.
const target = ['https://www.target.com/help/article/000062024', 'Target · In-store recycling']
const lowes = ['https://corporate.lowes.com/newsroom/stories/fresh-thinking/lowes-answers-your-recycling-faqs-so-you-dont-have-ask', 'Lowe’s · Bag collection']
const partners = ['https://nextrex.com/jsfapp/cdocs/20260116111846_9_jsfwd_493_q2_1.pdf#page=2', 'NexTrex · New York partners']
const bags = 'ITEM_c30166f35759'
const wrap = 'manual-plastic-film'
const bubble = 'ITEM_fa9b679f48d6'
const partner = {
  source: partners, materials: [bags, wrap], callFirst: true,
  note: 'NexTrex lists this chain in New York. Call this branch to confirm the bin and accepted film before visiting.',
}
export const filmPrograms = {
  Target: {
    dataset: 'target', source: target, materials: [bags, wrap, bubble],
    note: 'Look for the recycling station near the entrance. Check the bin label for accepted film.',
  },
  'Lowe’s': {
    dataset: 'lowes', source: lowes, materials: [bags],
    note: 'Look for the plastic bag collection station near the entrance. Ask the store about other film.',
  },
  'Stop & Shop': { ...partner, dataset: 'stopshop' },
  Wegmans: { ...partner, dataset: 'wegmans' },
}

export function filmSources(itemId) {
  return [...new Set(Object.values(filmPrograms).filter(p => p.materials.includes(itemId)).map(p => p.source))]
}
