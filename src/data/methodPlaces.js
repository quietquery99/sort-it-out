import { catalog, guideItems } from './disposal'
import { donationDirectory, donationMaterialFor, donationMaterials } from './donationLocations'
import { guideOptions, optionPlaces } from '../lib/guideOptions'

const materialLabel = tag => tag?.replaceAll('/', ' / ')
const keyFor = site => site.id || JSON.stringify([site.name, site.address])
const directoryById = new Map(donationDirectory.map(site => [site.id, site]))

// Keep each method/item/material relationship with its own source-specific hours and conditions.
// A center that takes clothes and electronics for donation may only recycle one of them.
function buildServices() {
  const services = []
  const linkedDonationTags = new Map()
  for (const item of guideItems) {
    for (const option of guideOptions(item)) {
      if (!option.method || option.rule?.status === 'prohibited') continue
      for (const place of optionPlaces(item, option, {})) {
        const { site } = place
        if (site.sample) continue
        let material = item.name
        if (place.directory) {
          const tag = site.layer === 'coat' ? 'Coats' : donationMaterialFor(option.donation.name)
          material = materialLabel(tag)
          if (!linkedDonationTags.has(site.id)) linkedDonationTags.set(site.id, new Set())
          linkedDonationTags.get(site.id).add(tag)
        }
        services.push({ ...place, method: option.method, material, itemId: item.id, itemName: item.name, ruleId: option.rule?.id })
      }
    }
  }

  // The full directory also has materials without a guide item, and listings asking visitors
  // to call about acceptance. Keep these leads browsable without inventing an item match.
  for (const site of donationDirectory) {
    const tags = donationMaterials(site)
    if (!tags.length) services.push({ site, method: 'donate', directory: true, material: null })
    for (const tag of tags) {
      if (!linkedDonationTags.get(site.id)?.has(tag)) {
        services.push({ site, method: 'donate', directory: true, material: materialLabel(tag) })
      }
    }
  }
  return services
}

function addService(places, service) {
  const key = keyFor(service.site)
  if (!places.has(key)) {
    // The shared summary uses facility-wide fields. Detailed hours and acceptance notes stay
    // on service.site for the exact item, including when this view combines several methods.
    const site = catalog.facilities[service.site.id] || directoryById.get(service.site.id) || service.site
    places.set(key, { key, site, tags: [], methods: [], services: [] })
  }
  const place = places.get(key)
  if (service.material && !place.tags.includes(service.material)) place.tags.push(service.material)
  if (!place.methods.includes(service.method)) place.methods.push(service.method)
  place.services.push(service)
}

let services
export function methodDirectory(method = '', items = null) {
  services ??= buildServices()
  const itemIds = items && new Set(items.map(item => item.id))
  const all = new Map()
  const materialsByPlace = new Map()
  for (const service of services) {
    if ((method && service.method !== method) || (itemIds && !itemIds.has(service.itemId))) continue
    addService(all, service)
    const label = service.material
    if (!label) continue
    if (!materialsByPlace.has(label)) materialsByPlace.set(label, new Map())
    addService(materialsByPlace.get(label), service)
  }
  const byMaterial = new Map([...materialsByPlace].map(([label, places]) => [label, [...places.values()]]))
  const materials = [...byMaterial].map(([label, places]) => ({ label, count: places.length }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  return { places: [...all.values()], materials, byMaterial }
}
