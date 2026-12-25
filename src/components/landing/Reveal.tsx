'use client'

import { useEffect, useRef } from 'react'

/**
 * Plays its children's `cp-in` animations when they scroll into view (globals.css). They are
 * fully drawn without it, so nothing is hidden before the script runs, with scripts off, or for
 * people who turned motion off.
 */
export default function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight) return
    el.dataset.reveal = 'wait'
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      el.dataset.reveal = 'play'
      seen.disconnect()
    }, { threshold: 0.5 })
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  return <div ref={ref} className={className}>{children}</div>
}
