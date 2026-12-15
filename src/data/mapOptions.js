import { methods } from './guideCatalog'
import { specialDropOff } from './terms.js'

// Only methods with physical locations or directory contacts belong on the map.
export const mapMethods = methods.filter(m => m.id !== 'collection')
  .map(m => ({ ...m, label: m.id === 'disposal' ? specialDropOff : m.label }))
  .concat({ id: 'goods', label: 'Find goods' })

export const sources = {
  scraps: 'NYC food scrap directory', facility: 'Verified facilities', donation: 'Community directory',
  program: 'Operator programs', shop: 'Shop directory', electronics: 'NYC electronics directory',
  textiles: 'DSNY textile directory',
}
export const communityDropOffs = 'Community drop-offs'
export const boroughs = ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']

export function mapPreset({ layer, shops, method }) {
  if (layer === 'coat') return { method: 'programs', place: 'drive' }
  if (shops) return {
    method: shops === 'all' ? '' : shops === 'repair' ? 'repair' : 'reuse',
    category: shops === 'resale' ? 'Secondhand dealers' : shops === 'thrift' ? 'Thrift & consignment' : '',
    source: 'shop',
  }
  const preset = {
    food: ['donate', 'Food'], donation: ['donate'],
    textile: ['donate', 'Clothing & shoes'], ecycle: ['recycle', 'Electronics'],
    compost: ['compost'], safe: ['disposal'], repair: ['repair'], resale: ['reuse'],
  }[layer]
  return { method: preset?.[0] || method || '', category: preset?.[1] || '', source: '' }
}
