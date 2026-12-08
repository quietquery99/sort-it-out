import { useEffect, useState } from 'react'
import { TileLayer } from 'react-leaflet'

const preview = import.meta.env.DEV || import.meta.env.MODE === 'guide-preview'
const localKey = preview && import.meta.env.VITE_CARTO_BASEMAP_KEY
const styles = { light: 'rastertiles/voyager', dark: 'dark_all' }

let keyRequest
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
  useEffect(() => {
    if (localKey) return
    let active = true
    getBasemapKey().then(value => { if (active) setKey(value) }).catch(() => {})
    return () => { active = false }
  }, [])

  if (!key) return null
  const url = 'https://{s}.basemaps.cartocdn.com/' + styles[theme] + '/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(key)
  return <TileLayer key={theme} url={url} subdomains="abcd" maxZoom={19} attribution="© OpenStreetMap, © CARTO" />
}
