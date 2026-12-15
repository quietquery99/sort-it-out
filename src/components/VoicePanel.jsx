import DataSources from './DataSources'
import { useCondition } from './Condition'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Ban, Camera, ChevronRight, Image as ImageIcon, Mic, Square, Volume2, VolumeX, Send, X } from 'lucide-react'
import { SortyArt } from './Sorty'
import guideIndex from 'virtual:guide-index'
import zips from '../data/nyc-zips.json'
import { preparePhoto } from '../lib/sortyPhoto'
import { guideMatches, sortyMethod, stripZip, wantsPlaces } from '../lib/sortySearch'
import { detectLanguage, languageCode, prompts } from '../lib/sortyLanguage'
import { speechLocale, speechPlayer } from '../lib/sortySpeech'
import labels from '../lib/sortyUI.json'

const byId = new Map(guideIndex.map(item => [item.id, item]))
const SortyPlaces = lazy(() => import('./SortyPlaces'))

const uiFor = language => labels[language] || labels.en
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
// Languages offered in the picker. Only those that have interface text in sortyUI.json are shown.
const PICK = [['en', 'English'], ['es', 'Español'], ['zh', '中文'], ['ru', 'Русский'], ['bn', 'বাংলা'], ['ht', 'Kreyòl ayisyen']].filter(([c]) => labels[c])
const savedLang = () => { try { const v = localStorage.getItem('sorty-lang'); return labels[v] ? v : null } catch { return null } }

function SortyRoutes({message:m,children}) {
  const name = m.subjectId === 'computers' ? 'computer' : m.options?.[0]?.name
  const [rows, condition] = useCondition(name, m.overview.rows, m.language)
  return <>{condition}<div className="sorty-routes">{rows.map(children)}</div></>
}

export default function VoicePanel({ onClose, onOpenItem, onMap }) {
  const [lang, setLang] = useState(() => savedLang() || languageCode(navigator.language) || 'en')
  const [player] = useState(() => speechPlayer(window.speechSynthesis, window.SpeechSynthesisUtterance, navigator.language))
  const [log, setLog] = useState(() => [{ who: 'bot', language: lang, text: uiFor(lang).intro }])
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [busy, setBusy] = useState(false)
  const [speakOn, setSpeakOn] = useState(true)
  const [note, setNote] = useState('')
  const rec = useRef(null), endRef = useRef(null)
  const request = useRef(null)
  const muted = useRef(false)
  useEffect(() => {
    window.speechSynthesis?.getVoices()
    return () => { request.current?.abort(); rec.current?.abort?.(); player.stop() }
  }, [player])

  useEffect(() => {
    // Keep the first line of a long reply visible even when nearby cards are loaded.
    const last = endRef.current?.previousElementSibling
    if (last) last.scrollIntoView({ block: last.offsetHeight > last.parentElement.clientHeight ? 'start' : 'nearest' })
  }, [log, busy])

  const [origin, setOrigin] = useState(null)
  const [showPlaces, setShowPlaces] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [chooser, setChooser] = useState(false)
  const camera = useRef(null), upload = useRef(null)
  const previous = useRef(null)
  const ui = uiFor(lang)
  const t = (en, zh) => lang === 'zh' ? zh : en

  useEffect(() => {
    if (!photo) { setPreview(''); return }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  async function choosePhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setChooser(false)
    setNote('')
    setBusy(true)
    try { setPhoto(await preparePhoto(file)) }
    catch { setNote(t('Choose a readable photo under 16 MB.', '请选择小于 16 MB 的有效照片。')) }
    finally { setBusy(false) }
  }

  function readAloud(message) {
    setNote('')
    player.play(message.text, message.language, () => setNote(uiFor(message.language).noVoice))
  }

  function reply(message) {
    setLang(message.language)
    setLog(l => [...l, { who: 'bot', ...message }])
    if (!muted.current) readAloud(message)
  }

  async function ask(value, selected = null, image = null, contextLanguage = lang, ruleId) {
    const s = value.trim()
    if ((!s && !image && !selected) || busy || request.current) return
    player.stop()
    setNote(''); setChooser(false); setShowPlaces(false)
    if (!image) setText('')
    const last = previous.current
    const zip = s.match(/\b\d{5}\b/)?.[0]
    if (zip && !zips[zip]) {
      setOrigin(null)
      setNote(t('Use an NYC ZIP code for nearby matches.', '请选择有效的纽约市邮编。'))
    } else if (zip) setOrigin({ zip, point: zips[zip] })
    const q = stripZip(s)
    const language = (selected || image ? contextLanguage : detectLanguage(q)) || contextLanguage
    const copy = prompts(language)
    const label = image ? ui.identify : selected?.label || selected?.name || s
    setLog(l => [...l, { who: 'you', text: label, language }])
    setLang(language)
    setBusy(true)
    const controller = new AbortController()
    request.current = controller
    let timeout
    async function post(path, body, type) {
      clearTimeout(timeout)
      timeout = setTimeout(() => controller.abort('timeout'), 35000)
      const res = await fetch('/api/' + path, {
        signal: controller.signal, method: 'POST', headers: { 'Content-Type': type, 'Accept-Language': language }, body,
      })
      if (!res.ok) throw new Error('AI unavailable')
      const data = await res.json()
      if (controller.signal.aborted) throw new Error('Canceled')
      return data
    }
    const choices = data => (data.ids || []).map(id => byId.get(id)).filter(Boolean)
      .map(item => ({ ...item, label: data.labels?.[item.id] || item.name }))
    try {
      if (image) {
        const options = choices(await post('identify', image, 'image/jpeg'))
        setPhoto(null)
        previous.current = null
        if (options.length !== 1) {
          reply({ text: options.length ? copy.confirmPhoto : copy.retryPhoto, language,
            options, choose: true, search: !options.length })
          return
        }
        // One catalog match goes straight to the same grounded answer as a typed item.
        selected = options[0]
      }
      const d = await post('chat', JSON.stringify({
        q: q || selected?.name || '', previousLanguage: contextLanguage,
        previousId: image ? undefined : last?.id, previousMethod: image ? undefined : last?.method,
        selectedId: selected?.id, ruleId, previousRuleId: image ? undefined : last?.ruleId,
      }), 'application/json')
      if (!d.answer?.trim()) throw new Error('AI unavailable')
      const options = choices(d)
      const subjectId = d.subjectId || (options.length === 1 ? options[0].id : null)
      previous.current = subjectId ? { id: subjectId, method: d.method, ruleId: d.ruleId } : null
      setShowPlaces(Boolean(zip || origin || d.nearby))
      reply({ text: d.answer, overview: d.overview, subjectId, ruleId: d.ruleId, language: languageCode(d.language) || language, options,
        search: d.fallback || !options.length, choose: d.choose, question: q, method: d.method })
      if (d.fallback && !selected) setText(v => v || s)
    } catch {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      if (image && !selected) {
        setPhoto(null)
        previous.current = null
        reply({ text: copy.retryPhoto, language, search: true })
        return
      }
      if (!selected) setText(v => v || s)
      const options = ruleId ? selected.items : selected ? [selected] : guideMatches(guideIndex, q, byId.get(last?.id)).slice(0, 8)
      const method = sortyMethod(q) || (!image && options[0]?.id === last?.id ? last?.method : '')
      previous.current = options.length === 1 ? { id: options[0].id, method } : null
      setShowPlaces(Boolean(zip || origin || wantsPlaces(q)))
      reply({ language, options, method, ruleId: ruleId || (options[0]?.id === last?.id && method === last?.method ? last?.ruleId : undefined), choose: options.length > 1, question: q, search: true, text: copy.unavailable })
    } finally {
      clearTimeout(timeout)
      request.current = null
      setBusy(false)
    }
  }
    // The user picks a language: the mic, greeting and examples switch to it.
  function chooseLang(code) {
    player.stop(); rec.current?.abort?.(); setListening(false); setNote('')
    setLang(code)
    try { localStorage.setItem('sorty-lang', code) } catch { /* ignore */ }
    setLog(l => (l.length === 1 ? [{ who: 'bot', language: code, text: uiFor(code).intro }] : l))
  }

  function listen() {
    if (!SR) { setNote('Voice input isn’t supported in this browser. Chrome, Edge and Safari work. You can type instead.'); return }
    player.stop(); setNote('')
    const r = new SR()
    r.lang = speechLocale(lang, navigator.language); r.interimResults = false; r.maxAlternatives = 1
    r.onresult = e => ask(e.results[0][0].transcript)
    r.onerror = e => setNote(e.error === 'not-allowed' ? 'Microphone permission is blocked. Allow it in your browser settings.' : 'I didn’t catch that. Try again.')
    r.onend = () => setListening(false)
    rec.current = r
    try { r.start(); setListening(true) } catch { setListening(false) }
  }
  const stop = () => { rec.current?.stop(); setListening(false) }

  return (
    <aside className="vp" lang={lang} aria-label="Sorty">
      <div className="vp-head">
        <SortyArt size={34} /><b>Sorty</b><span className="sp" />
        <select className="vsel" value={lang} onChange={e => chooseLang(e.target.value)} aria-label="Language">
          {!PICK.some(([c]) => c === lang) && <option value={lang}>{lang}</option>}
          {PICK.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
        <DataSources page="sorty" compact />
        <button className="xbtn" onClick={() => { player.stop(); muted.current = speakOn; setSpeakOn(!speakOn) }} aria-pressed={speakOn} aria-label={speakOn ? ui.mute : ui.unmute}>
          {speakOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button className="xbtn" onClick={onClose} aria-label={ui.close}><X size={17} /></button>
      </div>

      <div className="vp-log" aria-live="polite">
        {log.map((m, i) => {
          const local = uiFor(m.language)
          return (
            <div key={i} className={'msg ' + m.who} lang={m.language} dir="auto">
              {m.overview ? <>
                {m.overview.heading}
                <SortyRoutes message={m}>
                  {row => row.restricted
                    ? <div className="sorty-limit" key={row.id}>
                        <strong><Ban aria-hidden size={15} />{row.label}</strong>{row.detail}
                      </div>
                    : <button key={row.id} disabled={busy || !!photo || listening} onClick={() =>
                        ask(row.label, { id: m.subjectId, items: m.options, label: row.label }, null, m.language, row.id)}>
                        <strong>{row.label}<ChevronRight aria-hidden size={17} /></strong>{row.detail}
                      </button>}
                </SortyRoutes>
                {m.overview.followUp}
              </> : m.text}
              {m.who === 'bot' && i > 0 && (
                <span className="mact">
                  <button onClick={() => readAloud(m)}>{local.replay}</button>
                  {m.options?.map(item => m.choose
                    ? <button key={item.id} disabled={busy || !!photo} title={item.name} onClick={() => ask(m.question || item.name, item, null, m.language)}>{item.label || item.name}</button>
                    : <button key={item.id} title={item.name} onClick={() => { onClose(); onOpenItem(item.id) }}>{local === labels.en ? 'Open: ' + item.name : local.open}</button>)}
                  {m.search && <button onClick={() => { onClose(); onOpenItem() }}>{local.browse}</button>}
                  {i === log.length - 1 && !m.choose && m.options?.length === 1 &&
                    <button aria-expanded={showPlaces} onClick={() => setShowPlaces(!showPlaces)}>
                      {showPlaces ? local.hide : local.nearby}
                    </button>}
                </span>
              )}
              {i === log.length - 1 && showPlaces && !m.choose && m.options?.length === 1 &&
                <Suspense fallback={<p role="status">{local.thinking}</p>}>
                  <SortyPlaces id={m.options[0].id} method={m.method} ruleId={m.ruleId} origin={origin} setOrigin={setOrigin}
                    ui={local} language={m.language} onMap={layer => { onClose(); onMap(layer) }} />
                </Suspense>}
            </div>
          )
        })}
        {busy && <div className="msg bot" dir="auto">{photo ? ui.identifying : ui.thinking}</div>}
        {log.length === 1 && !photo && !busy && <div className="vp-ex">{[ui.example1, ui.example2, ui.example3].map(x => <button key={x} className="chip" onClick={() => ask(x)}>{x}</button>)}</div>}
        <div ref={endRef} />
      </div>

      {note && <p className="vp-note" role="status">{note}</p>}
      <input hidden ref={camera} type="file" aria-label={ui.take} accept="image/*" capture="environment" onChange={choosePhoto} />
      <input hidden ref={upload} type="file" aria-label={ui.upload} accept="image/*" onChange={choosePhoto} />
      {chooser && <div className="sorty-photo-options">
        <button onClick={() => camera.current.click()}><Camera size={16} />{ui.take}</button>
        <button onClick={() => upload.current.click()}><ImageIcon size={16} />{ui.upload}</button>
      </div>}
      {photo ? <div className="sorty-preview">
        {preview && <img src={preview} alt={t('Selected item', '已选物品')} />}
        <div dir="auto">{ui.preview}
          <div className="sorty-photo-options">
            <button disabled={busy} onClick={() => { setPhoto(null); setNote('') }}>{ui.cancel}</button>
            <button className="primary" disabled={busy} onClick={() => ask('', null, photo)}>{ui.identify}</button>
          </div>
        </div>
      </div> : <form className="vp-foot" onSubmit={e => { e.preventDefault(); ask(text) }}>
        <button type="button" disabled={busy} className={'mic' + (listening ? ' live' : '')} onClick={listening ? stop : listen} aria-label={listening ? ui.stop : ui.talk}>
          {listening ? <Square size={18} /> : <Mic size={20} />}
        </button>
        <button className="vp-camera" type="button" disabled={busy || listening} aria-label={lang === 'en' ? 'Identify a photo' : ui.identify} aria-expanded={chooser}
          onClick={() => setChooser(!chooser)}><Camera size={20} /></button>
        <input dir="auto" className="vin" maxLength={300} value={text} onChange={e => setText(e.target.value)}
          placeholder={listening ? ui.listening : ui.question} aria-label={lang === 'en' ? 'Type a question' : ui.question} />
        <button className="xbtn send" aria-label={ui.send} disabled={busy || listening || !text.trim()}><Send size={17} /></button>
      </form>}
    </aside>
  )
}
