import { items as generatedGuideItems } from '../src/data/disposal.published.json'
import { withManualItems } from '../src/data/manual-items.js'
import { DISTRICTS, districtWaste, monthName } from '../src/data/districts.js'
import { ITEMS } from '../src/data/items.js'
import { STREAMS } from '../src/data/streams.js'

const publishedGuideItems = withManualItems(generatedGuideItems)

const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const LANGS = { English: 'en', Spanish: 'es', Chinese: 'zh', Russian: 'ru', Bengali: 'bn', 'Haitian Creole': 'ht', Yiddish: 'yi' }
const PAMPHLET = [
  'Sort it right',
  'Food scraps and yard waste go in the brown bin.',
  'Batteries never go in the trash or recycling. Take them to a SAFE site.',
  'Look up any item at Sort It.',
]
const json = (data, status = 200) => Response.json(data, { status })

/* ---------------- translation helpers ---------------- */
// Translate between language codes; on any failure, return the original text.
async function tr(env, text, from, to) {
  if (from === to) return text
  try {
    const r = await env.AI.run('@cf/meta/m2m100-1.2b', { text, source_lang: from, target_lang: to })
    return r.translated_text || text
  } catch { return text }
}
const sentences = t => t.split(/(?<=[.!?])\s+/).filter(Boolean)
// The translation model works best one sentence at a time.
async function translateLong(env, text, lang) {
  if (lang === 'en') return text
  return (await Promise.all(sentences(text).map(s => tr(env, s, 'en', lang)))).join(' ')
}

/* ---------------- matching text to our rule book ---------------- */
function readObject(response) {
  if (response && typeof response === 'object') return response
  const match = String(response || '').match(/\{[\s\S]*\}/)
  return match ? JSON.parse(match[0]) : {}
}

// AI picks ONE catalog entry. It never writes rules itself.
async function matchOne(env, text, entries = ITEMS) {
  const catalog = entries.map(i => `${i.id}: ${i.name} (${i.keywords || i.aliases.join(', ')})`).join('\n')
  const ai = await env.AI.run(MODEL, {
    messages: [
      { role: 'system', content: `You match what a New York City resident wants to throw away to exactly ONE entry in our catalog. Reply with JSON only: {"id":"<catalog id or none>","why":"<one short sentence, max 20 words>"}. Use "none" if nothing fits. Never add rules or facts.\n\nCatalog:\n${catalog}` },
      { role: 'user', content: text },
    ],
    response_format: { type: 'json_schema', json_schema: {
      type: 'object', properties: { id: { type: 'string', enum: [...entries.map(i => i.id), 'none'] }, why: { type: 'string' } },
      required: ['id', 'why'],
    } },
    max_tokens: 150, temperature: 0,
  })
  const p = readObject(ai.response)
  return entries.some(i => i.id === p.id) ? { id: p.id, why: String(p.why || '').slice(0, 160) } : null
}

// Fast keyword search first (free and instant).
const STOP = new Set(['the','and','can','how','what','where','does','that','this','with','from','into','have','put','get','rid','out','throw','away','old','your','you','for','are','not','but','curb','is','it','my','do','on','in','to','of','or','an','at','be','go','goes','should','would','could','there','their','when','why','who','about','any','some','just','like','want','need'])
function tokens(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || [])
    .map(w => w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && !w.endsWith('ss') && w.endsWith('s') ? w.slice(0, -1) : w)
}
function keywordTop(text, n = 4) {
  const words = tokens(text).filter(w => w.length > 1 && !STOP.has(w))
  if (!words.length) return []
  const ranked = ITEMS
    .map(i => {
      const nm = tokens(i.name)
      const h = [...nm, ...tokens(i.keywords)]
      return { i, s: words.reduce((a, w) => a + (h.includes(w) ? 1 : 0) + (nm.includes(w) ? 1 : 0), 0) }
    })
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s)
  return ranked.filter(x => x.s === ranked[0].s).slice(0, n).map(x => x.i)
}

/* ---------------- routes ---------------- */
// POST /api/ask: Disposal tab "Ask AI" button.
async function ask(request, env) {
  const { q, catalog } = await request.json().catch(() => ({}))
  const text = String(q || '').trim().slice(0, 200)
  if (text.length < 2) return json({ error: 'Type an item first.' }, 400)
  try {
    const r = await matchOne(env, text, catalog === 'guide' && publishedGuideItems.length ? publishedGuideItems : ITEMS)
    return json(r || { id: 'none', why: '' })
  } catch { return json({ error: 'AI unavailable' }, 502) }
}

// POST /api/chat: Sorty's voice brain. Answers ONLY from the rule book entries we hand it.
async function chat(request, env) {
  const { q, language } = await request.json().catch(() => ({}))
  const lang = LANGS[language] || 'en'
  const text = String(q || '').trim().slice(0, 300)
  if (text.length < 2) return json({ error: 'Ask a question first.' }, 400)

  const qEn = await tr(env, text, lang, 'en')     // understand questions in any language
  let items = keywordTop(qEn)
  if (!items.length) {                            // keyword search found nothing: let the AI pick
    try { const m = await matchOne(env, qEn); if (m) items = [ITEMS.find(i => i.id === m.id)] } catch { /* fall through */ }
  }

  let answerEn, answerZh, fallback = false
  if (!items.length) {
    fallback = true
    answerZh = '暂时无法确认，请查看处理指南、访问 DSNY 网站或拨打 311。'
    answerEn = 'I’m not sure about that one. Try the Disposal tab, check the DSNY website, or call 311.'
  } else {
    const context = items.map(i => `- ${i.name} [${STREAMS[i.stream].name}]: ${i.steps.join(' ')} Why it matters: ${i.impact}`).join('\n')
    try {
      // Keep the original question and translate terms in context. Generic translation
      // can confuse a physical collection site with a website.
      const chinese = lang === 'zh'
      const instructions = chinese
        ? '你是纽约市垃圾分类助手 Sorty。用简体中文直接回答居民的问题，最多三句短句。只依据提供的资料，不要编造规定、条件、地址、日期或联系方式。资料不足时说明不确定，并建议查看 DSNY 官网或拨打 311。collection site 指实体回收点。除 ecycleNYC 等专有名词外，中文回答里不要夹杂英文。先在 answerZh 写完整的中文回答，再在 answerEn 写对应的英文译文。'
        : 'You are Sorty, a friendly New York City pigeon who helps residents sort waste. Answer ONLY using the CONTEXT. Use at most 3 short spoken sentences per language. No lists, emojis or markdown. If the context does not answer the question, say you are not sure and suggest the DSNY website or 311. If the question is about pickup days, the map, donating, or reporting a problem, point to Pick Up Times, Map, Disposal or Report an issue. Never invent rules, conditions, dates, phone numbers or addresses. Reply in English.'
      const ai = await env.AI.run(MODEL, {
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: chinese ? `资料\n${context}\n\n居民提问\n${text}` : `CONTEXT:\n${context}\n\nQUESTION: ${qEn}` },
        ],
        ...(chinese && { response_format: { type: 'json_schema', json_schema: {
          type: 'object', properties: { answerZh: { type: 'string' }, answerEn: { type: 'string' } },
          required: ['answerZh', 'answerEn'],
        } } }),
        max_tokens: chinese ? 320 : 160, temperature: 0,
      })
      if (chinese) {
        const pair = readObject(ai.response)
        if (typeof pair.answerEn === 'string' && typeof pair.answerZh === 'string' &&
            /\p{Script=Han}/u.test(pair.answerZh) && !/(?:\b[a-z]+\s+){3}[a-z]+/i.test(pair.answerZh)) {
          answerEn = pair.answerEn.trim()
          answerZh = pair.answerZh.trim().replace(/^[：:\s]+/u, '')
        }
      } else answerEn = typeof ai.response === 'string' ? ai.response.trim() : ''
    } catch { /* Keep the guide usable if the provider is unavailable. */ }
    if (!answerEn) {
      fallback = true
      answerZh = '暂时无法回答，请打开下方的物品指南查看处理方法。'
      answerEn = 'I can’t answer right now. Open a matching item below to check the disposal guide.'
    }
  }
  const answer = lang === 'zh' ? answerZh : await translateLong(env, answerEn, lang)
  return json({ answer, answerEn, fallback, queryEn: qEn, ids: items.slice(0, 2).map(i => i.id), rtl: lang === 'yi' })
}

// POST /api/brief: facts come from our data; the AI writes 3 sentences from them; then we translate.
async function brief(request, env) {
  const { districtId, language } = await request.json().catch(() => ({}))
  const d = DISTRICTS.find(x => x.id === districtId), lang = LANGS[language]
  if (!d || !lang) return json({ error: 'Unknown district or language.' }, 400)
  const w = districtWaste(d)
  if (!w) return json({ error: 'DSNY has no collection data for this district.' }, 400)
  const facts = { name: d.name, month: monthName(w.month), total: Math.round(w.total), diversion: w.diversion, refuse: Math.round(w.refuse), paper: Math.round(w.paper), mgp: Math.round(w.mgp), organics: Math.round(w.organics) }
  let en
  try {
    const ai = await env.AI.run(MODEL, {
      messages: [
        { role: 'system', content: 'You write plain-language briefs for NYC Community Boards. Use ONLY the facts given. Never invent numbers, programs, places or dates. Write exactly 3 short sentences: what the numbers show, the main problem, one outreach suggestion.' },
        { role: 'user', content: `District: ${d.name}\nMonth: ${facts.month}\nCurbside waste collected: ${facts.total} tons (trash ${facts.refuse}, paper ${facts.paper}, metal/glass/plastic ${facts.mgp}, organics ${facts.organics})\nRecycled or composted: ${facts.diversion}% (citywide potential 75%)` },
      ], max_tokens: 220,
    })
    en = ai.response?.trim()
    if (!en) throw new Error('Empty response')
  } catch { return json({ error: 'The AI service is not available right now. Please try again later.' }, 502) }
  const summary = await translateLong(env, en, lang)
  const pamphlet = await Promise.all(PAMPHLET.map(s => tr(env, s, 'en', lang)))
  return json({ facts, language, rtl: lang === 'yi', summary, pamphlet })
}

// POST /api/translate: translate short texts.
async function translateRoute(request, env) {
  const { texts, language } = await request.json().catch(() => ({}))
  const lang = LANGS[language]
  if (!lang || !Array.isArray(texts) || texts.length > 25) return json({ error: 'Bad request' }, 400)
  return json({ texts: await Promise.all(texts.map(t => tr(env, String(t).slice(0, 400), 'en', lang))), rtl: lang === 'yi' })
}

// POST /api/submissions: save a suggestion as "pending" in D1 (if the database is set up).
async function submissions(request, env) {
  const b = await request.json().catch(() => null)
  if (!b || !b.name || typeof b.name !== 'string') return json({ error: 'A name is required.' }, 400)
  if (b.website) return json({ ok: true })   // honeypot: bots fill this in
  if (!env.DB) return json({ ok: true, stored: false })
  const c = (v, n) => String(v || '').slice(0, n)
  await env.DB.prepare('INSERT INTO submissions (kind, name, address, details) VALUES (?, ?, ?, ?)')
    .bind(c(b.kind, 60), c(b.name, 120), c(b.address, 200), c(b.details, 800)).run()
  return json({ ok: true, stored: true })
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url), post = request.method === 'POST'
    if (pathname === '/api/basemap-config' && request.method === 'GET') {
      // This key is scoped to CARTO browser basemaps.
      return env.CARTO_BASEMAP_KEY
        ? Response.json({ key: env.CARTO_BASEMAP_KEY }, { headers: { 'Cache-Control': 'no-store' } })
        : json({ error: 'Basemap configuration unavailable' }, 503)
    }
    if (pathname === '/api/health') return json({ ok: true })
    if (pathname === '/api/ask' && post) return ask(request, env)
    if (pathname === '/api/chat' && post) return chat(request, env)
    if (pathname === '/api/brief' && post) return brief(request, env)
    if (pathname === '/api/translate' && post) return translateRoute(request, env)
    if (pathname === '/api/submissions' && post) return submissions(request, env)
    return json({ error: 'Not found' }, 404)
  },
}
