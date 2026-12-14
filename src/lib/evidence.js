export const evidenceLabels = {
  confirmed: 'Confirmed by organization', public: 'Listed by a public source',
  contact: 'Contact before visiting', license: 'License only',
}

// A directory import date is never proof the operator confirmed intake.
export function evidence(site, services = []) {
  if (site.confirmationDate && site.confirmationSource) return 'confirmed'
  if (services.length && services.every(s=>s.licenseOnly)) return 'license'
  if (site.evidenceLevel && site.evidenceLevel !== 'confirmed') return site.evidenceLevel
  if (services.length && services.every(s => s.datasets?.length && s.datasets.every(id => id.startsWith('dcwp-')))) return 'license'
  if (site.programOnly || site.closed || services.length && services.every(s =>
    s.material === 'Check with store' || !s.datasets?.length || s.datasets.every(id => id==='osm' || id.startsWith('dcwp-')))) return 'contact'
  return services.length || site.sources?.length || site.dsnyObjectId ? 'public' : 'contact'
}
