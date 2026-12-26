'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Camera } from 'lucide-react'
import WhichPactSheet from '@/components/pacts/WhichPactSheet'
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory'
import { startsWhen } from '@/lib/startsWhen'

/**
 * The camera button: one tap to post today's moment. It sits raised in the
 * middle of the bottom nav, with a badge counting pacts still waiting today.
 * With one pact waiting it opens the camera straight away; with more, it asks
 * which pact first (waiting ones on top). When none has started yet it posts Day 0.
 * With no pacts it starts a new one.
 */
export default function QuickPostButton({ onCreatePact }: { onCreatePact?: () => void }) {
  const router = useRouter()
  const { pacts, upcoming, isLoading } = useTodayStatus()
  // The nav is its own fixed layer, so its sheets render on <body> instead.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [picking, setPicking] = useState(false)
  const [capture, setCapture] = useState<TodayPact | null>(null)

  const waiting = pacts.filter((p) => !p.posted_today)

  // A reminder tap lands on /feed?checkin=<pact id> (or =pick): open the camera on
  // that pact, or the picker, once today's list has loaded. Read once per page load.
  const deepLinkHandled = useRef(false)
  useEffect(() => {
    if (deepLinkHandled.current || isLoading || typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const target = url.searchParams.get('checkin')
    deepLinkHandled.current = true
    if (!target) return
    url.searchParams.delete('checkin')
    window.history.replaceState(window.history.state, '', url.pathname + (url.search ? url.search : '') + url.hash)
    const pact = pacts.find((p) => String(p.id) === target)
    if (pact) setCapture(pact)
    else if (waiting.length === 1) setCapture(waiting[0])
    else if (pacts.length > 0) setPicking(true)
  }, [isLoading, pacts, waiting])

  const open = () => {
    if (isLoading) return
    // Nothing running yet: what's posted now is Day 0.
    if (pacts.length === 0 && upcoming.length > 0) return upcoming.length === 1 ? setCapture(upcoming[0]) : setPicking(true)
    if (pacts.length === 0) return onCreatePact ? onCreatePact() : router.push('/pacts/create')
    if (waiting.length === 1) return setCapture(waiting[0])
    if (pacts.length === 1) return setCapture(pacts[0])
    setPicking(true)
  }

  return (
    <>
      <span className="relative flex flex-1 items-start justify-center">
        <button
          type="button"
          onClick={open}
          aria-label={waiting.length > 0 ? `Post a moment, ${waiting.length} ${waiting.length === 1 ? 'pact' : 'pacts'} waiting` : 'Post a moment'}
          className="relative -mt-[14px] flex size-[52px] items-center justify-center rounded-full transition active:scale-95"
          style={{ background: '#243B70', color: '#FFFFFF', boxShadow: '0 0 0 4px var(--paper), 0 10px 22px -8px rgba(36,59,112,0.7)' }}
        >
          <Camera className="size-6" strokeWidth={2.2} aria-hidden="true" />
          {waiting.length > 0 && (
            <span key={waiting.length} aria-hidden="true" className="cp-pop-in absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-[5px] text-[11px] font-extrabold" style={{ background: '#FFFFFF', color: '#243B70', boxShadow: '0 0 0 0.75px #243B70' }}>
              {waiting.length}
            </span>
          )}
        </button>
      </span>

      <WhichPactSheet
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(pact) => {
          setPicking(false)
          setCapture(pact)
        }}
      />

      {mounted && capture && createPortal(<StoryCaptureSheet isOpen onClose={() => setCapture(null)} pactId={Number(capture.id)} pactTitle={capture.title} starts={startsWhen(capture)} notePrompt={dayNotePromptFor(capture)} metricUnit={metricUnit(capture?.title)} />, document.body)}
    </>
  )
}
