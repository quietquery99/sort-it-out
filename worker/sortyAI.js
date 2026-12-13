// Sorty only. Other Workers AI features retain their existing models.
export const SORTY_MODEL = '@cf/google/gemma-4-26b-a4b-it'

// Workers AI shares a daily account allocation. Leave headroom for other features.
// Round Gemma's input/output rates up. Reserve before inference so concurrent
// requests cannot all consume the last units. Only daily totals go into D1.
export const SORTY_BUDGET = 8000
const units = (input, output) => Math.ceil(input * 0.01 + output * 0.03)
const reserve = `INSERT INTO sorty_daily (day, units) VALUES (?, ?)
  ON CONFLICT(day) DO UPDATE SET units = units + excluded.units
  WHERE units + excluded.units <= ?
  RETURNING units`

export async function gemma(env, system, prompt, maxTokens, image) {
  const day = new Date().toISOString().slice(0, 10)
  const bytes = new TextEncoder().encode(system + prompt).length
  const budget = units(bytes + 120 + (image ? 2048 : 0), maxTokens)
  if (budget > SORTY_BUDGET || !await env.DB.prepare(reserve).bind(day, budget, SORTY_BUDGET).first()) {
    throw new Error('Daily limit reached')
  }
  const content = image ? [
    { type: 'text', text: prompt },
    { type: 'image_url', image_url: { url: image } },
  ] : prompt
  const result = await env.AI.run(SORTY_MODEL, {
    messages: [{ role: 'system', content: system }, { role: 'user', content }],
    // Reserve the short output window for the resident-facing answer.
    chat_template_kwargs: { enable_thinking: false },
    temperature: 0, max_tokens: maxTokens,
  })
  const { prompt_tokens: input, completion_tokens: output } = result.usage || {}
  if (Number.isInteger(input) && input > 0 && Number.isInteger(output) && output >= 0) {
    const refund = budget - units(input, output)
    if (refund > 0) await env.DB.prepare('UPDATE sorty_daily SET units = units - ? WHERE day = ?')
      .bind(refund, day).run().catch(() => {}) // Retain the reservation on failure.
  }
  const reply = result.choices?.[0]?.message?.content ?? result.response
  if (typeof reply !== 'string' || !reply.trim() || result.choices?.[0]?.finish_reason === 'length') {
    throw new Error('No complete answer')
  }
  return reply.trim()
}
