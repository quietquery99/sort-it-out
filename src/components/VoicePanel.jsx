import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Camera, Image as ImageIcon, Mic, Square, Volume2, VolumeX, Send, X } from 'lucide-react'
import { SortyArt } from './Sorty'
import guideIndex from 'virtual:guide-index'
import zips from '../data/nyc-zips.json'
import { preparePhoto } from '../lib/sortyPhoto'
import { guideMatches, sortyMethod, stripZip, wantsPlaces } from '../lib/sortySearch'
import { detectLanguage, languageCode, prompts } from '../lib/sortyLanguage'
import { speechLocale, speechPlayer } from '../lib/sortySpeech'

const byId = new Map(guideIndex.map(item => [item.id, item]))
const SortyPlaces = lazy(() => import('./SortyPlaces'))

const EXAMPLES = ['Can I put my old fridge on the curb?', 'Where do batteries go?', 'Is a pizza box compostable?']
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

export default function VoicePanel({ onClose, onOpenItem, onMap }) {
  const [lang, setLang] = useState(() => languageCode(navigator.language) || 'en')
  const [player] = useState(() => speechPlayer(window.speechSynthesis, window.SpeechSynthesisUtterance, navigator.language))
  const [log, setLog] = useState([{ who: 'bot', text: 'Ask about an item or show me a photo. Add an NYC ZIP code to find nearby places.' }])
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
  const chinese = lang === 'zh'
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

  function readAloud(message) {
    player.play(message.text, message.language, () => {
      setNote(message.language === 'zh' ? '当前设备无法朗读这条回复。可查看文字或点击重播。'
        : message.language === 'es' ? 'No se pudo leer la respuesta. Puedes volver a reproducirla.'
          : 'Audio unavailable. Read the reply or tap Replay to try again.')
    })
  }

  function reply(message) {
    setLang(message.language)
    setLog(l => [...l, { who: 'bot', ...message }])
    if (!muted.current) readAloud(message)
  }

  async function ask(value, selected = null, image = null, contextLanguage = lang) {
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
    const label = image ? t('Identify my photo', '识别照片') : selected?.name || s
    setLog(l => [...l, { who: 'you', text: label }])
    setLang(language)
    setBusy(true)
    const controller = new AbortController()
    request.current = controller
    let timeout
    async function post(path, body, type) {
      clearTimeout(timeout)
      timeout = setTimeout(() => controller.abort('timeout'), 25000)
      const res = await fetch('/api/' + path, {
        signal: controller.signal, method: 'POST', headers: { 'Content-Type': type }, body,
      })
      if (!res.ok) throw new Error('AI unavailable')
      const data = await res.json()
      if (controller.signal.aborted) throw new Error('Canceled')
      return data
    }
    const choices = data => (data.ids || []).map(id => byId.get(id)).filter(Boolean)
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
        selectedId: selected?.id,
      }), 'application/json')
      if (!d.answer?.trim()) throw new Error('AI unavailable')
      const options = choices(d)
      previous.current = options.length === 1 ? { id: options[0].id, method: d.method } : null
      setShowPlaces(Boolean(zip || origin || d.nearby))
      reply({ text: d.answer, language: languageCode(d.language) || language, options,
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
      const options = selected ? [selected] : guideMatches(guideIndex, q, byId.get(last?.id)).slice(0, 8)
      const method = sortyMethod(q) || (!image && options[0]?.id === last?.id ? last?.method : '')
      previous.current = options.length === 1 ? { id: options[0].id, method } : null
      setShowPlaces(Boolean(zip || origin || wantsPlaces(q)))
      reply({ language, options, method, search: true, text: copy.unavailable })
    } finally {
      clearTimeout(timeout)
      request.current = null
      setBusy(false)
    }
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
    <aside className="vp" aria-label="Talk to Sorty">
      <div className="vp-head">
        <SortyArt size={34} /><b>Sorty</b><span className="sp" />
        <button className="xbtn" onClick={() => { player.stop(); muted.current = speakOn; setSpeakOn(!speakOn) }} aria-pressed={speakOn} aria-label={speakOn ? 'Mute spoken replies' : 'Turn on spoken replies'}>
          {speakOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button className="xbtn" onClick={onClose} aria-label="Close"><X size={17} /></button>
      </div>

      <div className="vp-log" aria-live="polite">
        {log.map((m, i) => (
          <div key={i} className={'msg ' + m.who} lang={m.language} dir="auto">
            {i === 0 && chinese ? '输入物品名称、语音提问或上传照片。加上纽约市邮编，就能查找附近的地点。' : m.text}
            {m.who === 'bot' && i > 0 && (
              <span className="mact">
                <button onClick={() => readAloud(m)}>Replay</button>
                {m.options?.map(item => m.choose
                  ? <button key={item.id} disabled={busy || !!photo} onClick={() => ask(m.question || item.name, item, null, m.language)}>{item.name}</button>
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
        <input dir="auto" className="vin" maxLength={300} value={text} onChange={e => setText(e.target.value)}
          placeholder={listening ? t('Listening…', '聆听中…') : t('Ask about an item', '输入物品或追问')} aria-label="Type a question" />
        <button className="xbtn send" aria-label="Send" disabled={busy || listening || !text.trim()}><Send size={17} /></button>
      </form>}
    </aside>
  )
}
