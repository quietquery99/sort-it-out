import directoryUrl from './shop-directory.generated.json?url'
import textilesUrl from './textiles-directory.generated.json?url'

// Start both files alongside the map chunk, without loading the catalog on Home.
let files
async function readDirectory(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Directory unavailable')
  return response.json()
}
export function fetchDirectories() {
  return files ??= Promise.allSettled([readDirectory(directoryUrl), readDirectory(textilesUrl)])
}

export function resetDirectories() {
  files = null
}
