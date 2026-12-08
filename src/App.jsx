import { useEffect, useState } from 'react'
import { useTheme } from './hooks/useTheme'
import Nav from './components/Nav'
import CoatDriveBanner from './components/CoatDriveBanner'
import Home from './components/Home'
import Disposal from './components/Disposal'
import DisposalCatalog from './components/DisposalCatalog'
import { itemsById } from './data/disposal'
import Donate from './components/Donate'
import MapView from './components/MapView'
import Report from './components/Report'
import Learn from './components/Learn'
import Boards from './components/Boards'
import Guide from './components/Guide'
import Lookup from './components/Lookup'
import Events from './components/Events'
import Sorty from './components/Sorty'
import VoicePanel from './components/VoicePanel'

const itemFromUrl = () => new URLSearchParams(window.location.search).get('item')
const updateItemUrl = id => {
  const url = new URL(window.location.href)
  if (id) url.searchParams.set('item', id)
  else url.searchParams.delete('item')
  if (url.href !== window.location.href) window.history.replaceState(null, '', url)
}

export default function App() {
  const [tab, setTab] = useState(() => itemsById.has(itemFromUrl()) ? 'sort' : 'home')
  const [query, setQuery] = useState('')         // search typed on Home
  const [donateSlug, setDonateSlug] = useState(null) // donation item to open on the Donate page
  const [lookupId, setLookupId] = useState(null) // item picked from search suggestions or the pop-up
  const [mapLayer, setMapLayer] = useState(null) // layer chosen from another tab
  const [openId, setOpenId] = useState(itemFromUrl)
  const [voice, setVoice] = useState(false)      // is Sorty's panel open?
  const [guideId, setGuideId] = useState(null)   // item whose guide page is open, e.g. "clothes"
  const [learnPage, setLearnPage] = useState('district') // which Learn page is open
  const [theme, toggleTheme] = useTheme()
  useEffect(() => {
    const onPopState = () => {
      const id = itemFromUrl()
      if (itemsById.has(id)) { setOpenId(id); setQuery(''); setTab('sort') }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const top = () => window.scrollTo(0, 0)
  // Pickup is a page under Learn now; links that still say 'pickup' (e.g. the Home tile) go there.
  const go = (id, page) => { if (id === 'pickup') { id = 'learn'; page = 'pickup' } if (id === 'learn') setLearnPage(page || 'district'); updateItemUrl(null); setDonateSlug(null); setQuery(''); setMapLayer(null); setOpenId(null); setTab(id); top() }
  const openMap = layer => { updateItemUrl(null); setMapLayer(layer); setTab('map'); top() }
  const openItem = id => { updateItemUrl(itemsById.has(id) ? id : null); setOpenId(id); setQuery(''); setTab('sort'); top() }
  const lookup = (q, id = null) => { updateItemUrl(null); setQuery(q); setLookupId(id); setTab('lookup'); top() }
  const openDonate = slug => { updateItemUrl(null); setDonateSlug(slug); setTab('donate') }
  const openGuide = id => { updateItemUrl(null); setGuideId(id); setTab('guide'); top() }

  return (
    <>
      {/* Guide and lookup pages belong to Disposal, so keep that tab highlighted while it's open. */}
      <Nav tab={tab === 'guide' || tab === 'lookup' ? 'sort' : tab} sub={learnPage} onTab={go} theme={theme} onToggleTheme={toggleTheme} />
      <CoatDriveBanner onMap={() => openMap('coat')} />
      <main>
        {tab === 'home' && <Home onLookup={lookup} onTab={go} onSorty={() => setVoice(true)} />}
        {tab === 'sort' && (!openId || itemsById.has(openId)
          ? <DisposalCatalog key={query + (openId || '')} initial={query} initialId={openId} onMap={openMap} onItemUrl={updateItemUrl} onGuide={openGuide} onDonate={openDonate} />
          : <Disposal key={query + (openId || '')} initial={query} initialId={openId} onTab={go} onMap={openMap} onGuide={openGuide} />)}
        {tab === 'lookup' && <Lookup key={query + (lookupId || '')} query={query} itemId={lookupId} onSearch={lookup} onBack={() => go('home')} onMap={openMap} onItem={openItem} />}
        {tab === 'guide' && <Guide id={guideId} onBack={() => openItem(guideId)} onMap={openMap} />}
        {tab === 'donate' && <Donate key={donateSlug || 'all'} initialSlug={donateSlug} onMap={openMap} />}
        {tab === 'map' && <MapView key={JSON.stringify(mapLayer)} presetLayer={typeof mapLayer === 'string' ? mapLayer : null}
          presetDisposal={mapLayer?.ruleId ? mapLayer : null} presetDonation={mapLayer?.donation} onOpenItem={openItem} theme={theme} />}
        {tab === 'events' && <Events />}
        {tab === 'report' && <Report />}
        {tab === 'learn' && <Learn page={learnPage} onPage={page => go('learn', page)} />}
        {tab === 'boards' && <Boards />}
      </main>

      {voice && <VoicePanel onClose={() => setVoice(false)} onOpenItem={openItem} />}
      {tab !== 'home' && !voice && <Sorty onClick={() => setVoice(true)} />}
    </>
  )
}
