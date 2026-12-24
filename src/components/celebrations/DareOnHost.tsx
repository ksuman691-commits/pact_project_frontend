'use client'

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { DARE_ON_EVENT, type DareOnData } from '@/lib/dareOn'
import { lockScroll } from '@/lib/scrollLock'
import DareOnBeat from './DareOnBeat'

/**
 * Shows "They're in!" and "You're in!". It lives in the layout because the card that was
 * tapped often leaves the screen as the lists refresh, and the moment must outlast it.
 */
export default function DareOnHost() {
  const router = useRouter()
  const pathname = usePathname()
  const [data, setData] = useState<DareOnData | null>(null)
  const open = data != null

  useEffect(() => {
    // One at a time: a second yes while this is up still shows on its own card.
    const onDareOn = (event: Event) => setData((now) => now ?? (event as CustomEvent<DareOnData>).detail)
    window.addEventListener(DARE_ON_EVENT, onDareOn)
    return () => window.removeEventListener(DARE_ON_EVENT, onDareOn)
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

  const close = useCallback(() => setData(null), [])
  if (!data) return null
  const page = `/dares/${data.dare.id}`
  const go = () => (pathname === page ? close() : closeThenNavigate(close, () => router.push(page)))
  return createPortal(<DareOnBeat dare={data.dare} side={data.side} onClose={close} onGo={go} />, document.body)
}
