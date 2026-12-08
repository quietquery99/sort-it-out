import { Trash2, Gift, MapPin, CalendarDays, CalendarCheck, Flag, BookOpen, Mic } from 'lucide-react'
import Scene from './Scene'
import ItemSearch from './ItemSearch'
import { SortyArt } from './Sorty'
import { STREAMS } from '../data/streams'
import { catalog, guideItems } from '../data/disposal'

const IDEAS = ['Old fridge', 'Lithium battery', 'Greasy pizza box', 'Mattress', 'Paint']

// Item count rounded down to the nearest 50, e.g. 297 → "250+". Updates itself as items are added.
const itemCount = guideItems.length >= 50 ? `${Math.floor(guideItems.length / 50) * 50}+` : guideItems.length

// "Everything in one place": one tile per tab.
const TILES = [
  ['sort',   'Disposal guide',   `Disposal steps for ${itemCount} items.`, Trash2,       '#1E6BD6'],
  ['donate', 'Donate',           'Where can I donate it?',                  Gift,         '#C42675'],
  ['map',    'Map',              'Drop-off Locations: compost, e-waste, repair, etc.',    MapPin,       '#7B3FE4'],
  ['pickup', 'Pick Up Times',     'Your days, with reminders.',              CalendarDays, '#23904F'],
  ['events', 'Events',           'Food scrap and drop-off events near you.', CalendarCheck, '#B26A00'],
  ['learn',  'Learn',            'How much trash does your neighborhood produce?',        BookOpen,     '#0E8F8F'],
]
// The curbside bins outside NYC residential buildings (colors come from streams.js).
const BINS = [
  ['org',   'Brown bin',        'Food scraps & yard waste'],
  ['mgp',   'Blue bin',         'Metal, glass, plastic & cartons'],
  ['pap',   'Green bin',        'Paper & cardboard'],
  ['trash', 'Black or gray bin', 'Regular trash'],
]

// A simple wheelie bin drawing, filled with the bin's color.
function BinIcon({ color }) {
  return (
    <svg viewBox="0 0 64 72" width="56" height="63" aria-hidden="true">
      <rect x="6" y="8" width="52" height="10" rx="3" fill={color} />
      <rect x="6" y="8" width="52" height="10" rx="3" fill="#000" opacity=".25" />
      <rect x="26" y="3" width="12" height="6" rx="2" fill={color} />
      <path d="M10 18 H54 L50 62 H14 Z" fill={color} />
      <path d="M22 26 V54 M32 26 V54 M42 26 V54" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      <circle cx="18" cy="64" r="5" fill="#2b2b2b" stroke="#fff" strokeOpacity=".5" />
      <circle cx="46" cy="64" r="5" fill="#2b2b2b" stroke="#fff" strokeOpacity=".5" />
    </svg>
  )
}

export default function Home({ onLookup, onTab, onSorty }) {
  const journey = catalog.items.length > 0

  return (
    <>
      {/* Search on the left, the shortcut tiles on the right (stacked on phones). */}
      <div className="home-top">
      <section className="hero">
        <Scene />
        <div className="hero-in">
          <p className="eyebrow">NYC residential waste, sorted</p>
          <h1>What are you getting rid of?</h1>
          <p className="sub">Find disposal rules and places that accept your item.</p>
          <ItemSearch placeholder="What do you want to throw out?" onResult={onLookup}
            ideas={journey ? ['Laptop', 'Coffee cup', 'Batteries', 'Mattress', 'Pizza box'] : IDEAS} />
        </div>

        <div className="perch">
          <div className="bubble"><Mic size={14} aria-hidden="true" /> Tap me and ask out loud!</div>
          <button className="sorty-hero" onClick={onSorty} aria-label="Talk to Sorty the pigeon"><SortyArt size={92} /></button>
          <div className="ledge" />
        </div>
      </section>
      <div className="home-side">
      <h2 className="h2">Everything in one place</h2>
      <section className="tiles">
        {TILES.map(([id, title, desc, Icon, color]) => (
          <button key={id} className="tile" style={{ '--c': color }} onClick={() => onTab(id)}>
            <span className="ic"><Icon size={24} aria-hidden="true" /></span>
            <b>{title}</b>
            <span>{desc}</span>
          </button>
        ))}
      </section>
      </div>
      </div>

      <h2 className="h2">Your bins, in color.</h2>
      <section className="bin-legend" aria-label="Bin color legend">
        <p className="bin-legend-note">
          All properties with 1-9 residential units are required to use the official NYC Bin for non-recyclable trash disposal.
          Official bins for recycling and composting are also available for purchase, but buildings are not required to use them. 
          Compostable material can be set out in any bin that is properly labeled with a secure lid. 
          Recyclable material can be set out in any properly labeled container or in a clear plastic bag.
          Bins are available at NYC Home Depot stores. You may be eligible for compensation{" "}
          <a href="https://portal.311.nyc.gov/article/?kanumber=KA-03685" target="_blank" rel="noopener noreferrer">here</a>.
        </p>
        <ul className="bins">
          {BINS.map(([k, label, what]) => (
            <li key={k}>
              <BinIcon color={STREAMS[k].color} />
              <b>{label}</b>
              <span>{what}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="home-foot">
        <button className="linkish" onClick={() => onTab('report')}><Flag size={15} aria-hidden="true" />Report an issue</button>
      </p>
    </>
  )
}
