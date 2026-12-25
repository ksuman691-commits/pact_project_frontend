import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/**
 * True for people who turned motion off. Use this, not framer-motion's useReducedMotion, for
 * anything the server draws: that one already answers "true" on the first client render, so
 * React never corrects the server's starting state. The home page's headline stayed at
 * opacity 0 for everyone with "reduce motion" on (found 25 Dec 2026).
 */
export const useReduceMotion = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
