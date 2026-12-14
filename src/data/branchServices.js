import { SITES } from './sites'
import { getOperatorServices } from './operator-services'
import { itemMethods } from './guideCatalog'

const services = getOperatorServices(SITES)

// Local businesses supply service options with branch-specific policies.
// Keep these alongside the municipal rules and retain the original rule IDs.
export function withBranchServices(items) {
  return items.map(item => {
    const extra = services.filter(service => service.itemIds.includes(item.id)).map(service => ({
      id: service.id + '-' + item.id,
      method: service.method,
      title: service.title,
      summary: service.summary,
      status: 'conditional',
      operatorService: true, remote: !service.sites.length,
      details: service.details,
      sources: service.sources,
      reviewed: service.reviewed,
      sites: service.sites.map(site => ({ ...site, notes: Object.values(service.details), serviceHours: [] })),
    }))
    if (!extra.length) return item
    const enriched = { ...item, rules: [...(item.rules || []), ...extra] }
    return { ...enriched, methods: itemMethods(enriched) }
  })
}

// Keep a shared branch as one pin, even when it offers several services.
export function branchDirectory(items) {
  const sites = new Map(SITES.filter(site => !site.sample).map(site => [site.id, site]))
  for (const item of items) {
    for (const rule of item.rules || []) {
      if (!rule.operatorService) continue
      const layer = { Repair: 'repair', 'Electronics Recycling': 'recycle', Resell: 'resale', Donate: 'donation', 'Textile Recycling': 'textile' }[rule.method]
      for (const site of rule.sites) {
        const current = sites.get(site.id) || { ...site, layer, layers: [], source: 'Operator website' }
        sites.set(site.id, {
          ...current,
          layers: [...new Set([...current.layers, layer])],
          branchGuides: [...(current.branchGuides || []), { id: item.id, name: item.name, method: rule.method, layer }],
        })
      }
    }
  }
  return [...sites.values()]
}
