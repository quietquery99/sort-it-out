import { useEffect, useState } from 'react'
import { TileLayer } from 'react-leaflet'

const preview = import.meta.env.DEV || import.meta.env.MODE === 'guide-preview'
const localKey = preview && import.meta.env.VITE_CARTO_BASEMAP_KEY
const styles = { light: 'rastertiles/voyager', dark: 'dark_all' }

let keyRequest
// Avoid retrying a rejected local preview key on every map in this session.
let previewUnavailable = false
function getBasemapKey() {
  keyRequest ??= fetch('/api/basemap-config')
    .then(async response => {
      if (!response.ok) throw new Error('Basemap configuration unavailable')
      return (await response.json()).key
    })
    .catch(error => {
      keyRequest = undefined
      throw error
    })
  return keyRequest
}

export default function BasemapTiles({ theme = 'light' }) {
  const [key, setKey] = useState(localKey || '')
  const [fallback, setFallback] = useState(preview && previewUnavailable)
  useEffect(() => {
    if (localKey || fallback) return
    let active = true
    getBasemapKey().then(value => { if (active) setKey(value) }).catch(() => {
      if (active && preview) setFallback(true)
    })
    return () => { active = false }
  }, [fallback])

  if (fallback) return <TileLayer key="osm" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    maxZoom={19} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' />
  if (!key) return null
  const url = 'https://{s}.basemaps.cartocdn.com/' + styles[theme] + '/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(key)
  return <TileLayer key={theme} url={url} subdomains="abcd" maxZoom={19} attribution="© OpenStreetMap, © CARTO"
    eventHandlers={preview ? { tileerror: () => { previewUnavailable = true; setFallback(true) } } : undefined} />
}
