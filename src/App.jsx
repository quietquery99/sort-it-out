import { lazy, Suspense, useEffect, useState } from 'react'
import { useTheme } from './hooks/useTheme'
import DataSources from './components/DataSources'
import Nav from './components/Nav'
import CoatDriveBanner from './components/CoatDriveBanner'
import Home from './components/Home'
import guideIndex from 'virtual:guide-index'
import { publicSearchItems } from './data/publicElectronics'
import { methods } from './data/guideCatalog'
import { fetchDirectories } from './data/directoryFiles'
import { shopTypes } from './data/shopDirectory'
import { venues } from './data/compostVenues'
import { boroughs, mapPreset, communityDropOffs, mapMethods, sources } from './data/mapOptions'
import { datasets, givePlaces, isGiving, programPlaces } from './data/mapFacets'
import { PickupProvider } from './components/PickupProvider'
import Sorty from './components/Sorty'

const DisposalCatalog = lazy(() => import('./components/DisposalCatalog'))
const Disposal = lazy(() => import('./components/Disposal'))
const Report = lazy(() => import('./components/Report'))
const Learn = lazy(() => import('./components/Learn'))
const Boards = lazy(() => import('./components/Boards'))
const Guide = lazy(() => import('./components/Guide'))
const Lookup = lazy(() => import('./components/Lookup'))
const Events = lazy(() => import('./components/Events'))
const VoicePanel = lazy(() => import('./components/VoicePanel'))
const loadMap = () => import('./components/MapView')
const MapView = lazy(loadMap)
function prepareMap() {
  fetchDirectories()
  loadMap().catch(() => {}) // A failed speculative load can be retried on navigation.
}
const params = new URLSearchParams(location.search)
if (params.has('map') || params.has('shops')) prepareMap()

const itemIds = new Set([...guideIndex, ...publicSearchItems].map(item => item.id))
const mapSections = new Set(guideIndex.map(item => item.category))
mapSections.delete('Recyclables')

function guideFromUrl() {
  const params = new URLSearchParams(window.location.search)
  const id = params.get('item')
  const method = params.get('method')
  const shops = params.get('shops')
  const map = params.get('map') === 'baskets' ? 'all' : params.get('map')
  const learn = params.get('learn')
  const page = learn === 'guides' ? 'quiz' : learn
  const ruleId = params.get('rule')
  const donation = params.get('donation')
  const oldPlace = params.get('place')
  const place = ['thrift', 'vintage'].includes(oldPlace) ? 'secondhand' : oldPlace
  const section = params.get('section')
  const validSection = mapSections.has(section)
  // A topic from a retired section would otherwise act as an invisible filter.
  const topic = section && !validSection ? '' : params.get('topic') || ''
  const validPlace = (isGiving(map) && Object.hasOwn(givePlaces, place)) ||
    ((isGiving(map) || map === 'programs') && Object.hasOwn(programPlaces, place))
  const mapEntry = mapMethods.some(m => m.id === map) || ['all', 'give', 'programs'].includes(map)
    ? { map: true, method: map === 'all' ? '' : map, family: params.get('family') || '', category: params.get('category') || '',
        borough: boroughs.includes(params.get('borough')) ? params.get('borough') : '',
        listed: map === 'give' && place === 'secondhand' && params.get('intake') === 'listed',
        query: history.state?.mapQuery || '',
        section: validSection ? section : '', material: params.get('material') || '', topic,
        venue: [params.get('category'), topic].includes(communityDropOffs) && Object.hasOwn(venues, params.get('venue')) ? params.get('venue') : '',
        ...(ruleId && itemIds.has(id) ? { itemId: id, ruleId } : donation ? { donation } : {}),
        place: validPlace ? place : '',
        source: Object.hasOwn(datasets, params.get('source')) || Object.hasOwn(sources, params.get('source')) ? params.get('source') : '' }
    : null
  return {
    page: ['pickup', 'district', 'quiz'].includes(page) ? page : '',
    screen: ['disposal', 'officials', 'report'].includes(params.get('page')) ? params.get('page') : '',
    catalog: history.state?.catalog,
    lookup: params.get('page') === 'lookup' ? history.state?.lookup : null,
    events: params.has('events'),
    mapEntry: shopTypes.some(type => type.id === shops) ? { shops } : mapEntry,
    item: itemIds.has(id) ? id : null,
    method: methods.some(option => option.id === method) ? method : '',
  }
}

function updateGuideUrl(changes, state = history.state, push = false) {
  const url = new URL(window.location.href)
  for (const [name, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(name, value)
    else url.searchParams.delete(name)
  }
  if (push && url.href !== location.href) history.pushState(state, '', url)
  else if (url.href !== location.href || state !== history.state) history.replaceState(state, '', url)
}
function saveCatalog(catalog) {
  const { item, method } = catalog
  updateGuideUrl({ page: item || method ? null : 'disposal', item, method }, { catalog })
}
const clearMap = { page: null, borough: null, intake: null, shops: null, map: null, section: null, family: null, category: null, topic: null, place: null, venue: null, source: null, rule: null, donation: null, material: null, learn: null, events: null }
const entryTab = entry => entry.mapEntry ? 'map' : entry.item || entry.method ? 'sort' : entry.page ? 'learn' : entry.events ? 'events' : entry.lookup ? 'lookup' :
  ({ disposal: 'sort', officials: 'boards', report: 'report' })[entry.screen] || 'home'
const updateMapUrl = ({ method, section, family, topic, category, place, venue, source, itemId, ruleId, donation, material, borough, listed, query }, push = false) =>
  updateGuideUrl({ ...clearMap, item: itemId, rule: ruleId, donation, method: null, map: method || 'all', section, family, topic, category, place, venue, source, material, borough,
    intake: listed ? 'listed' : null }, { mapQuery: query || '' }, push)

export default function App() {
  const [guideEntry, setGuideEntry] = useState(() => ({ ...guideFromUrl(), visit: 0 }))
  const [tab, setTab] = useState(entryTab(guideEntry))
  const [query, setQuery] = useState(guideEntry.lookup?.q || '')
  const [lookupId, setLookupId] = useState(guideEntry.lookup?.id || null)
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
      setQuery(entry.lookup?.q || '')
      setLookupId(entry.lookup?.id || null)
      setMapLayer(entry.mapEntry)
      setLearnPage(entry.page || 'district')
      setTab(entryTab(entry))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [returnMap])

  const top = () => window.scrollTo(0, 0)
  const openItem = (item = null, method = '') => {
    updateGuideUrl({ ...clearMap, page: item || method ? null : 'disposal', item: itemIds.has(item) ? item : null, method }, null, true)
    setGuideEntry(previous => ({ item, method, visit: previous.visit + 1 }))
    setQuery('')
    setTab('sort')
    top()
  }
  // Keep Leaflet, the selected place, filters and both scroll panes mounted for this trip.
  const openMapItem = (item, method) => {
    const url = window.location.href
    setReturnMap({ url, trigger: document.activeElement, scroll: window.scrollY })
    openItem(item, method)
  }
  const backToMap = returnMap ? () => window.history.back() : null
  const go = (id, page, district) => {
    if (id === 'map' && backToMap) return backToMap()
    setReturnMap(null)
    if (tab === id && (id === 'map' || id === 'sort')) return top()
    if (id === 'sort' || id === 'donate') return openItem(null, id === 'donate' ? 'donate' : '')
    if (id === 'pickup') { id = 'learn'; page = 'pickup' }
    if (id === 'learn') setLearnPage(page || 'district')
    if (id === 'map') { prepareMap(); updateMapUrl({}, true) }
    else if (id === 'learn' || id === 'events') updateGuideUrl({ ...clearMap, item: null, method: null,
      ...(district && { district }), learn: id === 'learn' ? page || 'district' : '', events: id === 'events' ? 'calendar' : '' }, null, true)
    else updateGuideUrl({ ...clearMap, item: null, method: null, page: id === 'boards' ? 'officials' : id === 'report' ? 'report' : '' }, null, true)
    setQuery('')
    setMapLayer(null)
    setTab(id)
    top()
  }
  const openMap = layer => {
    setReturnMap(null)
    prepareMap()
    if (layer?.map || layer?.ruleId || layer?.donation) updateMapUrl(layer, true)
    else if (layer?.shops) updateGuideUrl({ ...clearMap, item: null, method: null, shops: layer.shops }, null, true)
    else updateMapUrl(mapPreset({ layer }), true)
    setMapLayer(layer)
    setTab('map')
    top()
  }
  const lookup = (q, id = null) => {
    updateGuideUrl({ ...clearMap, item: null, method: null, page: 'lookup' }, { lookup: { q, id } }, true)
    setQuery(q); setLookupId(id); setTab('lookup'); top()
  }
  const openGuide = id => { setGuideId(id); setTab('guide'); top() }

  return (
    <>
      {/* Guide and lookup pages belong to Disposal, so keep that tab highlighted while it's open. */}
      <Nav prepareMap={prepareMap} tab={tab === 'guide' || tab === 'lookup' ? 'sort' : tab} sub={learnPage} onTab={go} theme={theme} onToggleTheme={toggleTheme}>
        <DataSources page={tab === 'learn' ? learnPage : tab} />
        {tab !== 'home' && <CoatDriveBanner compact onMap={() => openMap('coat')} />}
        {tab !== 'home' && !voice && <Sorty onClick={() => setVoice(true)} />}
      </Nav>
      <PickupProvider theme={theme}><main data-page={tab === 'learn' ? learnPage : tab} className={['map','events','learn'].includes(tab) ? 'tool-screen' : ''}>
        {tab === 'home' && <CoatDriveBanner onMap={() => openMap('coat')} />}
        {tab === 'home' && <Home prepareMap={prepareMap} onLookup={lookup} onTab={go} onSorty={() => setVoice(true)} />}
        <Suspense fallback={<p role="status">{tab === 'map' ? 'Loading locations…' : 'Loading…'}</p>}>
        {tab === 'sort' && (!guideEntry.item || itemIds.has(guideEntry.item)
          ? <DisposalCatalog key={guideEntry.visit} saved={guideEntry.catalog} initialId={guideEntry.item} initialMethod={guideEntry.method}
              onBackToMap={backToMap} onMap={openMap} onChange={saveCatalog} onGuide={openGuide} />
          : <Disposal key={guideEntry.visit} initial={query} initialId={guideEntry.item} onTab={go} onMap={openMap} onGuide={openGuide} />)}
        {tab === 'lookup' && <Lookup key={query + (lookupId || '')} query={query} itemId={lookupId} onSearch={lookup} onBack={() => go('home')} onMap={openMap} onItem={openItem} />}
        {tab === 'guide' && <Guide id={guideId} onBack={() => openItem(guideId)} onMap={openMap} />}
        {(tab === 'map' || returnMap) && <div hidden={tab !== 'map'}><MapView key={JSON.stringify(mapLayer)} presetLayer={typeof mapLayer === 'string' ? mapLayer : null}
          presetShops={mapLayer?.shops} presetFilter={mapLayer?.map ? mapLayer : null} onFilter={updateMapUrl}
          presetDisposal={mapLayer?.ruleId ? mapLayer : null} presetDonation={mapLayer?.donation} onOpenItem={openMapItem} theme={theme} /></div>}
        {tab === 'events' && <Events />}
        {tab === 'report' && <Report />}
        {tab === 'learn' && <Learn page={learnPage} onPage={(page, code) => go('learn', page, code)} />}
        {tab === 'boards' && <Boards />}
        </Suspense>
      </main></PickupProvider>

      {voice && <Suspense fallback={null}><VoicePanel onClose={() => setVoice(false)} onOpenItem={openItem} onMap={openMap} /></Suspense>}
    </>
  )
}
