import { useEffect, useState } from 'react'
import { useTheme } from './hooks/useTheme'
import Nav from './components/Nav'
import CoatDriveBanner from './components/CoatDriveBanner'
import Home from './components/Home'
import Disposal from './components/Disposal'
import DisposalCatalog from './components/DisposalCatalog'
import { itemsById, methods } from './data/disposal'
import MapView from './components/MapView'
import { shopTypes } from './data/shopDirectory'
import { venues } from './data/compostVenues'
import { communityDropOffs, mapMethods, mapSections, sources } from './data/mapPlaces'
import { datasets, givePlaces, isGiving, programPlaces } from './data/mapFacets'
import Report from './components/Report'
import Learn from './components/Learn'
import { PickupProvider } from './components/Pickup'
import Boards from './components/Boards'
import Guide from './components/Guide'
import Lookup from './components/Lookup'
import Events from './components/Events'
import Sorty from './components/Sorty'
import VoicePanel from './components/VoicePanel'

function guideFromUrl() {
  const params = new URLSearchParams(window.location.search)
  const id = params.get('item')
  const method = params.get('method')
  const shops = params.get('shops')
  const map = params.get('map') === 'baskets' ? 'all' : params.get('map')
  const page = params.get('learn')
  const ruleId = params.get('rule')
  const donation = params.get('donation')
  const oldPlace = params.get('place')
  const place = ['thrift', 'vintage'].includes(oldPlace) ? 'secondhand' : oldPlace
  const section = params.get('section')
  const validSection = mapSections.includes(section)
  // A topic from a retired section would otherwise act as an invisible filter.
  const topic = section && !validSection ? '' : params.get('topic') || ''
  const validPlace = (isGiving(map) && Object.hasOwn(givePlaces, place)) ||
    ((isGiving(map) || map === 'programs') && Object.hasOwn(programPlaces, place))
  const mapEntry = mapMethods.some(m => m.id === map) || ['all', 'give', 'programs'].includes(map)
    ? { map: true, method: map === 'all' ? '' : map, family: params.get('family') || '', category: params.get('category') || '',
        section: validSection ? section : '', material: params.get('material') || '', topic,
        venue: [params.get('category'), topic].includes(communityDropOffs) && Object.hasOwn(venues, params.get('venue')) ? params.get('venue') : '',
        ...(ruleId && itemsById.has(id) ? { itemId: id, ruleId } : donation ? { donation } : {}),
        place: validPlace ? place : '',
        source: Object.hasOwn(datasets, params.get('source')) || Object.hasOwn(sources, params.get('source')) ? params.get('source') : '' }
    : null
  return {
    page: ['pickup', 'district', 'quiz', 'guides'].includes(page) ? page : '',
    events: params.has('events'),
    mapEntry: shopTypes.some(type => type.id === shops) ? { shops } : mapEntry,
    item: itemsById.has(id) ? id : null,
    method: methods.some(option => option.id === method) ? method : '',
  }
}

function updateGuideUrl(changes) {
  const url = new URL(window.location.href)
  for (const [name, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(name, value)
    else url.searchParams.delete(name)
  }
  if (url.href !== window.location.href) window.history.replaceState(null, '', url)
}
const updateItemUrl = item => updateGuideUrl({ item })
const updateMethodUrl = method => updateGuideUrl({ method })
const clearMap = { shops: null, map: null, section: null, family: null, category: null, topic: null, place: null, venue: null, source: null, rule: null, donation: null, material: null, learn: null, events: null }
const entryTab = entry => entry.mapEntry ? 'map' : entry.item || entry.method ? 'sort' : entry.page ? 'learn' : entry.events ? 'events' : 'home'
const updateMapUrl = ({ method, section, family, topic, category, place, venue, source, itemId, ruleId, donation, material }) =>
  updateGuideUrl({ ...clearMap, item: itemId, rule: ruleId, donation, method: null, map: method || 'all', section, family, topic, category, place, venue, source, material })

export default function App() {
  const [guideEntry, setGuideEntry] = useState(() => ({ ...guideFromUrl(), visit: 0 }))
  const [tab, setTab] = useState(entryTab(guideEntry))
  const [query, setQuery] = useState('')         // search typed on Home
  const [lookupId, setLookupId] = useState(null) // item picked from search suggestions or the pop-up
  const [mapLayer, setMapLayer] = useState(guideEntry.mapEntry)
  const [returnMap, setReturnMap] = useState(null)
  const [voice, setVoice] = useState(false)      // is Sorty's panel open?
  const [guideId, setGuideId] = useState(null)   // item whose guide page is open, e.g. "clothes"
  const [learnPage, setLearnPage] = useState(guideEntry.page || 'district')
  const [theme, toggleTheme] = useTheme()
  useEffect(() => {
    const onPopState = () => {
      if (returnMap && window.location.href === returnMap.url) {
        setTab('map')
        setReturnMap(null)
        requestAnimationFrame(() => {
          window.scrollTo({ top: returnMap.scroll, behavior: 'instant' })
          returnMap.trigger?.focus({ preventScroll: true })
        })
        return
      }
      setReturnMap(null)
      const entry = guideFromUrl()
      setGuideEntry(previous => ({ ...entry, visit: previous.visit + 1 }))
      setQuery('')
      setMapLayer(entry.mapEntry)
      setLearnPage(entry.page || 'district')
      setTab(entryTab(entry))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [returnMap])

  const top = () => window.scrollTo(0, 0)
  const clearGuideUrl = (shops = null) => updateGuideUrl({ ...clearMap, item: null, method: '', shops })
  const openItem = (item = null, method = '') => {
    updateGuideUrl({ ...clearMap, item: itemsById.has(item) ? item : null, method })
    setGuideEntry(previous => ({ item, method, visit: previous.visit + 1 }))
    setQuery('')
    setTab('sort')
    top()
  }
  // Keep Leaflet, the selected place, filters and both scroll panes mounted for this trip.
  const openMapItem = (item, method) => {
    const url = window.location.href
    setReturnMap({ url, trigger: document.activeElement, scroll: window.scrollY })
    window.history.pushState(null, '', url)
    openItem(item, method)
  }
  const backToMap = returnMap ? () => window.history.back() : null
  const go = (id, page) => {
    if (id === 'map' && backToMap) return backToMap()
    setReturnMap(null)
    if (id === 'sort' || id === 'donate') return openItem(null, id === 'donate' ? 'donate' : '')
    if (id === 'pickup') { id = 'learn'; page = 'pickup' }
    if (id === 'learn') setLearnPage(page || 'district')
    if (id === 'map') updateMapUrl({})
    else if (id === 'learn' || id === 'events') updateGuideUrl({ ...clearMap, item: null, method: null,
      learn: id === 'learn' ? page || 'district' : '', events: id === 'events' ? 'calendar' : '' })
    else clearGuideUrl()
    setQuery('')
    setMapLayer(null)
    setTab(id)
    top()
  }
  const openMap = layer => {
    setReturnMap(null)
    if (layer?.map || layer?.ruleId || layer?.donation) updateMapUrl(layer)
    else clearGuideUrl(layer?.shops)
    setMapLayer(layer)
    setTab('map')
    top()
  }
  const lookup = (q, id = null) => { clearGuideUrl(); setQuery(q); setLookupId(id); setTab('lookup'); top() }
  const openGuide = id => { clearGuideUrl(); setGuideId(id); setTab('guide'); top() }

  return (
    <>
      {/* Guide and lookup pages belong to Disposal, so keep that tab highlighted while it's open. */}
      <Nav tab={tab === 'guide' || tab === 'lookup' ? 'sort' : tab} sub={learnPage} onTab={go} theme={theme} onToggleTheme={toggleTheme} />
      <PickupProvider theme={theme}><main>
        <CoatDriveBanner onMap={() => openMap('coat')} />
        {tab === 'home' && <Home onLookup={lookup} onTab={go} onSorty={() => setVoice(true)} />}
        {tab === 'sort' && (!guideEntry.item || itemsById.has(guideEntry.item)
          ? <DisposalCatalog key={guideEntry.visit} initial={query} initialId={guideEntry.item} initialMethod={guideEntry.method}
              onBackToMap={backToMap} onMap={openMap} onItemUrl={updateItemUrl} onMethodUrl={updateMethodUrl} onGuide={openGuide} />
          : <Disposal key={guideEntry.visit} initial={query} initialId={guideEntry.item} onTab={go} onMap={openMap} onGuide={openGuide} />)}
        {tab === 'lookup' && <Lookup key={query + (lookupId || '')} query={query} itemId={lookupId} onSearch={lookup} onBack={() => go('home')} onMap={openMap} onItem={openItem} />}
        {tab === 'guide' && <Guide id={guideId} onBack={() => openItem(guideId)} onMap={openMap} />}
        {(tab === 'map' || returnMap) && <div hidden={tab !== 'map'}><MapView key={JSON.stringify(mapLayer)} presetLayer={typeof mapLayer === 'string' ? mapLayer : null}
          presetShops={mapLayer?.shops} presetFilter={mapLayer?.map ? mapLayer : null} onFilter={updateMapUrl}
          presetDisposal={mapLayer?.ruleId ? mapLayer : null} presetDonation={mapLayer?.donation} onOpenItem={openMapItem} theme={theme} /></div>}
        {tab === 'events' && <Events />}
        {tab === 'report' && <Report />}
        {tab === 'learn' && <Learn page={learnPage} onPage={page => go('learn', page)} />}
        {tab === 'boards' && <Boards />}
      </main></PickupProvider>

      {voice && <VoicePanel onClose={() => setVoice(false)} onOpenItem={openItem} />}
      {tab !== 'home' && !voice && <Sorty onClick={() => setVoice(true)} />}
    </>
  )
}
