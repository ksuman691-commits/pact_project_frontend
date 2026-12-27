'use client'

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { DARE_ON_EVENT, type DareMoment } from '@/lib/dareOn'
import { lockScroll } from '@/lib/scrollLock'
import CheerBeat from './CheerBeat'
import DareOnBeat from './DareOnBeat'

/**
 * Shows "They're in!", "You're in!" and the confetti page for a cheer. It lives in the layout
 * because the card that was tapped often leaves the screen as the lists refresh, and the moment
 * must outlast it. Several at once wait their turn.
 */
export default function DareOnHost() {
  const router = useRouter()
  const pathname = usePathname()
  const [queue, setQueue] = useState<{ id: number; moment: DareMoment }[]>([])
  const open = queue.length > 0

  useEffect(() => {
    let next = 0
    const onMoment = (event: Event) => {
      const id = (next += 1)
      setQueue((now) => [...now, { id, moment: (event as CustomEvent<DareMoment>).detail }])
    }
    window.addEventListener(DARE_ON_EVENT, onMoment)
    return () => window.removeEventListener(DARE_ON_EVENT, onMoment)
  }, [])

  useEffect(() => {
    if (!open) return
    document.body.dataset.celebrating = '1'
    const unlock = lockScroll()
    return () => {
      delete document.body.dataset.celebrating
      unlock()
    }
  }, [open])

  const close = useCallback(() => setQueue((now) => now.slice(1)), [])
  if (!open) return null
  const { id, moment } = queue[0]
  if (moment.kind === 'cheer') return createPortal(<CheerBeat key={id} dares={moment.dares} side={moment.side} count={moment.count} onClose={close} />, document.body)
  const page = `/dares/${moment.dare.id}`
  const go = () => (pathname === page ? close() : closeThenNavigate(close, () => router.push(page)))
  return createPortal(<DareOnBeat key={id} dare={moment.dare} side={moment.side} onClose={close} onGo={go} />, document.body)
}
