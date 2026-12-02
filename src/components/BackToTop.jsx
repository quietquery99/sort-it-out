import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

// Floating "Back to top" button that appears once you have scrolled down a bit.
export default function BackToTop() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  if (!show) return null
  return (
    <button className="to-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
      <ArrowUp size={18} aria-hidden="true" />Back to top
    </button>
  )
}
