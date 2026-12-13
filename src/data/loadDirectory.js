import { mapDirectory } from './mapPlaces'
import directoryUrl from './shop-directory.generated.json?url'
import textilesUrl from './textiles-directory.generated.json?url'

// The five shop exports load only for map or directory visitors. A failed request
// must leave the municipal facilities and guide contacts available.
let directoryRequest
async function readDirectory(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Directory unavailable')
  return response.json()
}
export function loadDirectory() {
  directoryRequest ??= Promise.allSettled([readDirectory(directoryUrl), readDirectory(textilesUrl)])
    .then(([shop, textiles]) => {
      const failed = [shop.status === 'rejected' && 'Shop', textiles.status === 'rejected' && 'Textile'].filter(Boolean)
      if (failed.length) directoryRequest = null
      return { ...shop.value, rows: mapDirectory(shop.value?.shops || [], textiles.value), failed: failed.join(' and ') }
    })
  return directoryRequest
}
