import { useEffect, useState } from 'react'

const fromUrl = () => new URLSearchParams(location.search).get('generated') === '1'

// Report pages open on an intro until `generated=1` is in the URL, so links can skip it and Back returns to it.
export function useGenerated() {
  const [generated, setGenerated] = useState(fromUrl)
  useEffect(() => {
    const restore = () => setGenerated(fromUrl())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  function generate({ replace = false } = {}) {
    const url = new URL(location.href)
    url.searchParams.set('generated', '1')
    history[replace ? 'replaceState' : 'pushState'](history.state, '', url)
    setGenerated(true)
    window.scrollTo(0, 0)
  }
  return [generated, generate]
}

export const hasDistrict = () => new URLSearchParams(location.search).has('district')
