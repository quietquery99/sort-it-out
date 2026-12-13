import { mapDirectory } from './mapPlaces'
import { fetchDirectories, resetDirectories } from './directoryFiles'

// The five shop exports load only for map or directory visitors. A failed request
// must leave the municipal facilities and guide contacts available.
let directoryRequest
export function loadDirectory() {
  directoryRequest ??= fetchDirectories()
    .then(([shop, textiles]) => {
      const failed = [shop.status === 'rejected' && 'Shop', textiles.status === 'rejected' && 'Textile'].filter(Boolean)
      if (failed.length) {
        resetDirectories()
        directoryRequest = null
      }
      return { ...shop.value, rows: mapDirectory(shop.value?.shops || [], textiles.value), failed: failed.join(' and ') }
    }).catch(error => {
      resetDirectories()
      directoryRequest = null
      throw error
    })
  return directoryRequest
}
