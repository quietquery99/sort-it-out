import { useEffect, useState } from 'react'
import { DISTRICTS } from '../data/districts'

function fromUrl() {
  const code = new URLSearchParams(location.search).get('district')
  return DISTRICTS.find(d => d.code === code) || DISTRICTS[0]
}

export function useDistrict() {
  const [district, setDistrict] = useState(fromUrl)
  useEffect(() => {
    const restore = () => setDistrict(fromUrl())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  function select(event) {
    const url = new URL(location.href)
    url.searchParams.set('district', event.target.value)
    history.pushState(history.state, '', url)
    setDistrict(fromUrl())
  }
  return [district, select]
}
