const preview = import.meta.env.DEV || import.meta.env.MODE === 'guide-preview'
const localKey = preview && import.meta.env.VITE_CARTO_BASEMAP_KEY

// Production builds use the key stored on the Worker at request time.
export const TILES = localKey ? {
  light: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(localKey),
  dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(localKey),
} : {
  light: '/api/basemap/light/{z}/{x}/{y}{r}.png',
  dark: '/api/basemap/dark/{z}/{x}/{y}{r}.png',
}
