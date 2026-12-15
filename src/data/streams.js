import { materials } from './terms.js'

// Every disposal stream and its color (used on cards, pins and chips everywhere).
export const STREAMS = {
  org:   { name: 'Brown bin · ' + materials.organics, color: '#7A4A27' },
  mgp:   { name: 'Blue bin · ' + materials.mgp, color: '#1E6BD6' },
  pap:   { name: 'Green bin · ' + materials.paper, color: '#23904F' },
  ecy:   { name: 'ecycleNYC · Electronics',          color: '#7B3FE4' },
  don:   { name: 'DonateNYC · Reuse',                color: '#C42675' },
  safe:  { name: 'SAFE Disposal · Hazardous',        color: '#B26A00' },
  trash: { name: materials.refuse,                   color: '#5F6B76' },
  store: { name: 'Store or pharmacy take-back',      color: '#0E8F8F' },
  bulk:  { name: 'Bulk item collection',             color: '#4B6584' },
}
