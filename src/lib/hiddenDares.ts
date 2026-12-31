'use client'

import { useState } from 'react'

/** Open dares this person dismissed from Home. On this phone only; they stay in Discover. */
const key = (userId: number) => `cp:hidden-dares:${userId}`
// An open dare runs for up to 7 days, so older ones have long gone.
const KEEP = 100

function read(userId: number): number[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem(key(userId)) || '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'number') : []
  } catch {
    return []
  }
}

export function useHiddenDares(userId: number): { hidden: number[]; hide: (dareId: number) => void } {
  const [hidden, setHidden] = useState(() => read(userId))
  const hide = (dareId: number) => {
    const next = [...hidden.filter((id) => id !== dareId), dareId].slice(-KEEP)
    setHidden(next)
    try {
      window.localStorage.setItem(key(userId), JSON.stringify(next))
    } catch {
      // Storage blocked: it just hides for this visit.
    }
  }
  return { hidden, hide }
}
