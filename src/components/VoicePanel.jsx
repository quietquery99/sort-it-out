import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Camera, Image as ImageIcon, Mic, Square, Volume2, VolumeX, Send, X } from 'lucide-react'
import { SortyArt } from './Sorty'
import guideIndex from 'virtual:guide-index'
import zips from '../data/nyc-zips.json'
import { preparePhoto } from '../lib/sortyPhoto'
import { guideMatches, sortyMethod, stripZip, wantsPlaces } from '../lib/sortySearch'

const byId = new Map(guideIndex.map(item => [item.id, item]))
const SortyPlaces = lazy(() => import('./SortyPlaces'))

// [language name, speech code]. An empty code means browsers don't offer speech for it.
const LANGS = [['English', 'en-US'], ['Spanish', 'es-ES'], ['Chinese', 'zh-CN'], ['Russian', 'ru-RU'], ['Bengali', 'bn-IN'], ['Haitian Creole', ''], ['Yiddish', '']]
const EXAMPLES = ['Can I put my old fridge on the curb?', 'Where do batteries go?', 'Is a pizza box compostable?']
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

// Find a voice on this device for the language (null if none).
function findVoice(code) {
  if (!code || !('speechSynthesis' in window)) return null
  const pre = code.slice(0, 2).toLowerCase()
  return window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase().replace('_', '-').startsWith(pre)) || null
}
// Speak text aloud. Returns false if this device has no voice for the language.
function speak(text, code) {
  const v = findVoice(code)
  if (!v) return false
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = v; u.lang = v.lang
  window.speechSynthesis.speak(u)
  return true
}

export default function VoicePanel({ onClose, onOpenItem, onMap }) {
  const [lang, setLang] = useState('English')
  const [log, setLog] = useState([{ who: 'bot', text: 'Ask about an item or show me a photo. Add an NYC ZIP code to find nearby places.' }])
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [busy, setBusy] = useState(false)
  const [speakOn, setSpeakOn] = useState(true)
  const [note, setNote] = useState('')
  const rec = useRef(null), endRef = useRef(null)
  const request = useRef(null)
  const muted = useRef(false)
  useEffect(() => () => { request.current?.abort(); rec.current?.abort?.() }, [])
  const code = LANGS.find(l => l[0] === lang)[1]

  useEffect(() => {
    // Keep the first line of a long reply visible even when nearby cards are loaded.
    const last = endRef.current?.previousElementSibling
    if (last) last.scrollIntoView({ block: last.offsetHeight > last.parentElement.clientHeight ? 'start' : 'nearest' })
  }, [log, busy])
  // Browsers load their voice list a moment after the page opens; ask for it early.
  useEffect(() => {
    const s = window.speechSynthesis
    if (!s) return
    const f = () => s.getVoices()
    f(); s.addEventListener('voiceschanged', f)
    return () => { s.removeEventListener('voiceschanged', f); s.cancel() }
  }, [])

  const [origin, setOrigin] = useState(null)
  const [showPlaces, setShowPlaces] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [chooser, setChooser] = useState(false)
  const camera = useRef(null), upload = useRef(null)
  const previous = useRef(null)
  const chinese = lang === 'Chinese'
  const t = (en, zh) => chinese ? zh : en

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

  async function ask(value, selected = null, image = null) {
    const s = value.trim()
    if ((!s && !image && !selected) || busy || request.current) return
    window.speechSynthesis?.cancel()
    setNote(''); setChooser(false); setShowPlaces(false)
    if (!image) setText('')
    const last = previous.current
    const zip = s.match(/\b\d{5}\b/)?.[0]
    if (zip && !zips[zip]) {
      setOrigin(null)
      setNote(t('Use an NYC ZIP code for nearby matches.', '请选择有效的纽约市邮编。'))
    } else if (zip) setOrigin({ zip, point: zips[zip] })
    const q = stripZip(s) || (selected ? selected.name : t('Where can I take it?', '可以送到哪里？'))
    const label = image ? t('Identify my photo', '识别照片') : selected?.name || s
    setLog(l => [...l, { who: 'you', text: label }])
    setBusy(true)
    const controller = new AbortController()
    request.current = controller
    const timeout = setTimeout(() => controller.abort('timeout'), 25000)
    try {
      const res = await fetch(image ? '/api/identify' : '/api/chat', {
        signal: controller.signal, method: 'POST',
        headers: { 'Content-Type': image ? 'image/jpeg' : 'application/json' },
        body: image || JSON.stringify({ q, language: lang, previousId: last?.id, previousMethod: last?.method, selectedId: selected?.id }),
      })
      if (!res.ok) throw new Error('AI unavailable')
      const d = await res.json()
      const options = (d.ids || []).map(id => byId.get(id)).filter(Boolean)
      if (image) {
        setPhoto(null)
        previous.current = null
        const question = options.length ? t('Which item is in your photo? Confirm before I look up the rules.', '照片里是哪一件物品？请确认后再查看处理方法。')
          : t('I couldn’t identify the item. Try another photo or type its name.', '无法识别，请重拍或输入物品名称。')
        setLog(l => [...l, { who: 'bot', text: question, code, options, choose: true, search: !options.length }])
        return
      }
      if (!d.answer?.trim()) throw new Error('AI unavailable')
      previous.current = options.length === 1 ? { id: options[0].id, method: d.method } : null
      setShowPlaces(Boolean(zip || origin || d.nearby))
      setLog(l => [...l, { who: 'bot', text: d.answer, options, rtl: d.rtl, code, search: d.fallback || !options.length,
        choose: d.choose, question: q, method: d.method }])
      if (d.fallback) setText(v => v || s)
      if (!muted.current && !speak(d.answer, code))
        setNote(code ? 'This device has no voice for that language, so I’ll show the text only.' : 'Spoken replies aren’t available in this language yet. The text is above.')
    } catch {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      if (image) {
        setNote(t('Photo recognition is unavailable. Try again or type the item.', '暂时无法识别照片，请重试或输入物品名称。'))
        setPhoto(null)
        return
      }
      setText(v => v || s)
      const options = selected ? [selected] : guideMatches(guideIndex, q, byId.get(last?.id)).slice(0, 8)
      const method = sortyMethod(q) || (options[0]?.id === last?.id ? last?.method : '')
      previous.current = options.length === 1 ? { id: options[0].id, method } : null
      setShowPlaces(Boolean(zip || origin || wantsPlaces(q)))
      setLog(l => [...l, { who: 'bot', code, options, method, search: true,
        text: t('I can’t answer right now. Check the disposal guide or try again.', '暂时无法回答。你可以打开物品指南，或稍后重试。') }])
    } finally {
      clearTimeout(timeout)
      request.current = null
      setBusy(false)
    }
  }

  function listen() {
    if (!SR) { setNote('Voice input isn’t supported in this browser. Chrome, Edge and Safari work. You can type instead.'); return }
    if (!code) { setNote('Voice input isn’t available for this language. Please type your question.'); return }
    window.speechSynthesis?.cancel(); setNote('')
    const r = new SR()
    r.lang = code; r.interimResults = false; r.maxAlternatives = 1
    r.onresult = e => ask(e.results[0][0].transcript)
    r.onerror = e => setNote(e.error === 'not-allowed' ? 'Microphone permission is blocked. Allow it in your browser settings.' : 'I didn’t catch that. Try again.')
    r.onend = () => setListening(false)
    rec.current = r
    try { r.start(); setListening(true) } catch { setListening(false) }
  }
  const stop = () => { rec.current?.stop(); setListening(false) }

  return (
    <aside className="vp" aria-label="Talk to Sorty">
      <div className="vp-head">
        <SortyArt size={34} /><b>Sorty</b><span className="sp" />
        <select className="vsel" disabled={busy || listening} value={lang} onChange={e => { window.speechSynthesis?.cancel(); setLang(e.target.value); setNote('') }} aria-label="Language">
          {LANGS.map(l => <option key={l[0]}>{l[0]}</option>)}
        </select>
        <button className="xbtn" onClick={() => { window.speechSynthesis?.cancel(); muted.current = speakOn; setSpeakOn(!speakOn) }} aria-pressed={speakOn} aria-label={speakOn ? 'Mute spoken replies' : 'Turn on spoken replies'}>
          {speakOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button className="xbtn" onClick={onClose} aria-label="Close"><X size={17} /></button>
      </div>

      <div className="vp-log" aria-live="polite">
        {log.map((m, i) => (
          <div key={i} className={'msg ' + m.who} dir={m.rtl ? 'rtl' : 'ltr'}>
            {i === 0 && chinese ? '输入物品名称、语音提问或上传照片。加上纽约市邮编，就能查找附近的地点。' : m.text}
            {m.who === 'bot' && i > 0 && (
              <span className="mact">
                <button onClick={() => { if (!speak(m.text, m.code)) setNote('No voice available for this language here.') }}>Replay</button>
                {m.options?.map(item => m.choose
                  ? <button key={item.id} disabled={busy || !!photo} onClick={() => ask(m.question || item.name, item)}>{item.name}</button>
                  : <button key={item.id} onClick={() => { onClose(); onOpenItem(item.id) }}>Open: {item.name}</button>)}
                {m.search && <button onClick={() => { onClose(); onOpenItem() }}>Browse disposal guide</button>}
                {i === log.length - 1 && !m.choose && m.options?.length === 1 &&
                  <button aria-expanded={showPlaces} onClick={() => setShowPlaces(!showPlaces)}>
                    {showPlaces ? t('Hide places', '收起地点') : t('Nearby places', '附近地点')}
                  </button>}
              </span>
            )}
            {i === log.length - 1 && showPlaces && !m.choose && m.options?.length === 1 &&
              <Suspense fallback={<p role="status">Loading places…</p>}>
                <SortyPlaces id={m.options[0].id} method={m.method} origin={origin} setOrigin={setOrigin}
                  chinese={chinese} onMap={layer => { onClose(); onMap(layer) }} />
              </Suspense>}
          </div>
        ))}
        {busy && <div className="msg bot">{photo ? t('Identifying…', '正在识别…') : t('Thinking…', '正在查询…')}</div>}
        {log.length === 1 && !photo && !busy && <div className="vp-ex">{(chinese ? ['冰箱怎么处理？', '充电电池可以扔进垃圾桶吗？', '披萨盒能堆肥吗？'] : EXAMPLES).map(x => <button key={x} className="chip" onClick={() => ask(x)}>{x}</button>)}</div>}
        <div ref={endRef} />
      </div>

      {note && <p className="vp-note" role="status">{note}</p>}
      <input hidden ref={camera} type="file" aria-label="Take photo" accept="image/*" capture="environment" onChange={choosePhoto} />
      <input hidden ref={upload} type="file" aria-label="Choose photo" accept="image/*" onChange={choosePhoto} />
      {chooser && <div className="sorty-photo-options">
        <button onClick={() => camera.current.click()}><Camera size={16} />{t('Take photo', '拍照')}</button>
        <button onClick={() => upload.current.click()}><ImageIcon size={16} />{t('Choose photo', '选择照片')}</button>
      </div>}
      {photo ? <div className="sorty-preview">
        {preview && <img src={preview} alt={t('Selected item', '已选物品')} />}
        <div>{t('Send this photo to Cloudflare AI for identification? Keep personal details out of view.', '将照片发送到 Cloudflare AI 识别物品？请避开个人信息。')}
          <div className="sorty-photo-options">
            <button disabled={busy} onClick={() => { setPhoto(null); setNote('') }}>{t('Cancel', '取消')}</button>
            <button className="primary" disabled={busy} onClick={() => ask('', null, photo)}>{t('Identify', '识别物品')}</button>
          </div>
        </div>
      </div> : <form className="vp-foot" onSubmit={e => { e.preventDefault(); ask(text) }}>
        <button type="button" disabled={busy} className={'mic' + (listening ? ' live' : '')} onClick={listening ? stop : listen} aria-label={listening ? 'Stop listening' : 'Start talking'}>
          {listening ? <Square size={18} /> : <Mic size={20} />}
        </button>
        <button className="vp-camera" type="button" disabled={busy || listening} aria-label="Identify a photo" aria-expanded={chooser}
          onClick={() => setChooser(!chooser)}><Camera size={20} /></button>
        <input className="vin" maxLength={300} value={text} onChange={e => setText(e.target.value)}
          placeholder={listening ? t('Listening…', '聆听中…') : t('Ask about an item', '输入物品或追问')} aria-label="Type a question" />
        <button className="xbtn send" aria-label="Send" disabled={busy || listening || !text.trim()}><Send size={17} /></button>
      </form>}
    </aside>
  )
}
