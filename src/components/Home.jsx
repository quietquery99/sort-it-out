import { Trash2, MapPin, CalendarDays, CalendarCheck, Flag, ChartColumn, CircleHelp, Mic } from 'lucide-react'
import Scene from './Scene'
import ItemSearch from './ItemSearch'
import { SortyArt } from './Sorty'
import { STREAMS } from '../data/streams'
import guideItems from 'virtual:guide-index'

const IDEAS = ['Old fridge', 'Lithium battery', 'Greasy pizza box', 'Sofa', 'Paint']

const TILES = [
  ['sort',   'Disposal guide',   `Donation and disposal options for ${guideItems.length} items.`, Trash2, '#1E6BD6'],
  ['map',    'Map',              'Drop-off Locations: compost, e-waste, repair, etc.',    MapPin,       '#7B3FE4'],
  ['pickup', 'Pick Up Times',    'Find your collection days and set reminders.', CalendarDays, '#23904F'],
  ['events', 'Events',           'Find recycling, composting and repair events.', CalendarCheck, '#B26A00'],
  ['district', 'Your district in numbers', 'How much trash does your neighborhood produce?', ChartColumn, '#0E8F8F'],
  ['quiz', 'Quiz', 'How well do you know your trash?', CircleHelp, '#C42675'],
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

export default function Home({ prepareMap, onLookup, onTab, onSorty }) {
  const journey = guideItems.length > 0

  return (
    <>
      {/* Search on the left, the shortcut tiles on the right (stacked on phones). */}
      <div className="home-top">
      <section className="hero">
        <Scene />
        <div className="hero-in">
          <p className="eyebrow">NYC residential waste, sorted</p>
          <h1>What are you getting rid of?</h1>
          <p className="sub">Find ways to donate, recycle or dispose of your item and see where to take it.</p>
          <ItemSearch placeholder="Enter an item or ask a question" onResult={onLookup}
            ideas={journey ? ['Laptop', 'Coffee cup', 'Batteries', 'Sofa', 'Pizza box'] : IDEAS} />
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
          <button key={id} className="tile" onFocus={id === 'map' ? prepareMap : undefined} onMouseEnter={id === 'map' ? prepareMap : undefined} style={{ '--c': color }} onClick={() =>
            id === 'district' || id === 'quiz' ? onTab('learn', id) : onTab(id)}>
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
