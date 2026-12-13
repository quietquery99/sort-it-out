// Prefer a natural voice for the reply language, never an unrelated default.
export function speechLocale(language, browser) {
  if (browser?.split('-')[0].toLowerCase() === language) return browser
  return ({ en: 'en-US', zh: 'zh-CN', es: 'es-ES', ru: 'ru-RU', bn: 'bn-BD', ht: 'ht-HT',
    ja: 'ja-JP', ko: 'ko-KR', fr: 'fr-FR', pt: 'pt-BR', de: 'de-DE', it: 'it-IT' })[language] || language
}

export function bestVoice(voices, locale) {
  const tag = locale.toLowerCase()
  const language = tag.split('-')[0]
  let best, score = -1
  for (const voice of voices) {
    const lang = voice.lang.toLowerCase().replaceAll('_', '-')
    if (lang.split('-')[0] !== language) continue
    const quality = /natural|neural|premium|enhanced|自然|增强|增強/i.test(voice.name) ? 10
      : /google/i.test(voice.name) ? 5 : 0
    const rank = quality + (lang === tag ? 3 : 0) + (voice.default ? 1 : 0)
    if (rank > score) { best = voice; score = rank }
  }
  return best
}

// Bind each pending playback to one turn. Closing, muting or sending another
// question cancels both active speech and a delayed voiceschanged callback.
export function speechPlayer(synth, Utterance, browser) {
  let pending, active
  function stop() {
    pending?.()
    if (active) {
      active.onerror = active.onend = null
      active = null
      synth.cancel()
    }
  }
  function play(text, language, onError) {
    stop()
    if (!synth || !Utterance) return onError()
    const locale = speechLocale(language, browser)
    // Read the overview a row at a time, with a natural pause between methods.
    const parts = text.split(/\n+/).filter(Boolean)
    function start() {
      pending?.()
      try {
        const voices = synth.getVoices()
        const voice = bestVoice(voices, locale)
        if (voices.length && !voice) return onError()
        const utterance = new Utterance(parts.shift())
        if (voice) utterance.voice = voice
        utterance.lang = voice?.lang || locale
        utterance.rate = 0.97
        utterance.onend = () => {
          if (active !== utterance) return
          active = null
          if (parts.length) start()
        }
        utterance.onerror = e => {
          if (active !== utterance) return
          active = null
          if (!['interrupted', 'canceled'].includes(e.error)) onError()
        }
        active = utterance
        if (synth.paused) synth.resume()
        synth.speak(utterance)
      } catch { active = null; onError() }
    }
    if (bestVoice(synth.getVoices(), locale)) return start()
    const timer = setTimeout(start, 900)
    pending = () => {
      clearTimeout(timer)
      synth.removeEventListener('voiceschanged', ready)
      pending = null
    }
    function ready() { if (bestVoice(synth.getVoices(), locale)) start() }
    synth.addEventListener('voiceschanged', ready)
  }
  return { play, stop }
}
