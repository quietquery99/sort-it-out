const styles = {
  light: 'rastertiles/voyager',
  dark: 'dark_all',
}

export async function basemapTile(request, pathname, env) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } })

  const match = /^\/api\/basemap\/(light|dark)\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})(@2x)?\.png$/.exec(pathname)
  if (!match) return new Response(null, { status: 404 })
  const [, theme, z, x, y, retina = ''] = match
  if (+z > 19 || +x >= 2 ** +z || +y >= 2 ** +z) return new Response(null, { status: 404 })

  const key = env.CARTO_BASEMAP_KEY
  if (!key) return new Response('Basemap is not configured', { status: 503 })

  const url = new URL('https://a.basemaps.cartocdn.com/' + styles[theme] + '/' + +z + '/' + +x + '/' + +y + retina + '.png')
  url.searchParams.set('key', key)

  try {
    const tile = await fetch(url, { redirect: 'error', headers: { Referer: new URL(request.url).origin + '/' } })
    if (tile.ok && tile.headers.get('Content-Type')?.startsWith('image/png')) {
      return new Response(tile.body, { headers: {
        'Content-Type': 'image/png',
        'Cache-Control': tile.headers.get('Cache-Control') || 'public, max-age=3600',
      } })
    }
  } catch {
    // Keep provider failures and the upstream URL out of the public response.
  }
  return new Response('Basemap provider unavailable', { status: 502 })
}
