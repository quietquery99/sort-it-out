// Community messages stay in the private review queue. NYC311 drafts never use this endpoint.
const json = (data, status = 200) => Response.json(data, { status })
const kinds = new Set(['New drop-off location', 'Place correction', 'New event', 'Event correction',
  'Website issue', 'Contact the team', 'Outdated hours', 'Recycling or swap event'])

export async function submissions(request, env) {
  const b = await request.json().catch(() => null)
  const bad = error => json({ error }, 400)
  if (!kinds.has(b?.kind) || b.website) return bad('Invalid submission.')
  const { kind } = b
  const get = k => typeof b[k] === 'string' ? b[k].trim() : ''
  const name = get('name'), address = get('address'), details = get('details')
  const email = get('email'), source = get('source'), day = get('day'), time = get('time')
  if (!name || name.length > 300 || address.length > 400 || details.length > 1000 ||
      source.length > 500 || email.length > 254 || get('ref').length > 300) return bad('Check the name and length of the submitted text.')
  if (['New drop-off location', 'New event'].includes(kind) && !address) return bad('Enter the location or “Online”.')
  if (['Place correction', 'Event correction', 'Website issue', 'Contact the team'].includes(kind) && !details)
    return bad('Please describe your request.')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Please check your email address.')
  if (source && (!/^https?:\/\/\S+$/i.test(source) || !URL.canParse(source))) return bad('Check the link to the source.')
  if ((day || kind === 'New event') && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day)) return bad('Enter a valid event date.')
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return bad('Check the event time.')
  const message = [get('ref') && 'Listing ID · ' + get('ref'), day && 'Event date · ' + day,
    time && 'NYC time · ' + time, details, source && 'Source · ' + source].filter(Boolean).join('\n')
  const unavailable = () => json({ error: 'We could not save your message. Try again later.' }, 503)
  if (!env.DB) return unavailable()
  try {
    const result = await env.DB.prepare('INSERT INTO submissions (kind, name, address, details, reply_email) VALUES (?, ?, ?, ?, ?)')
      .bind(kind, name, address, message, email || null).run()
    if (!result.success || result.meta?.changes !== 1) return unavailable()
    const id = result.meta.last_row_id
    return json({ ok: true, stored: true, ticket: id ? 'SI-' + String(id).padStart(6, '0') : undefined })
  } catch {
    return unavailable()
  }
}
