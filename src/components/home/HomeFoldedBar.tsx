'use client'

import { useEffect, useState, type ReactNode } from 'react'
import CircleMark from '@/components/brand/CircleMark'
import NotificationsButton from '@/components/home/NotificationsButton'
import QuickCreateButtons from '@/components/home/QuickCreateButtons'
import { useTabIsOpen } from '@/components/tabs/tabPanel'

// The full top bar is about 54px tall: fold once it has gone, open again just before it's back.
// Two values, so the bar doesn't flicker when a thumb rests right on the line.
const FOLD_AT = 56
const OPEN_AT = 36

function useFolded(): boolean {
  const [folded, setFolded] = useState(false)
  // While Home only peeks in during a swipe, the page's scroll is another tab's.
  const isOpen = useTabIsOpen()
  useEffect(() => {
    if (!isOpen) return
    const read = () => setFolded((was) => window.scrollY > (was ? OPEN_AT : FOLD_AT))
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [isOpen])
  return folded
}

/**
 * Home's frozen top (option B, 22 Dec 2026, https://claude.ai/artifact/RSu8rNiEgz2gUUwa5VCbZ5).
 * The full top scrolls away with the page and this one 60px bar takes its place: the mark,
 * the check-in that closes next (`children`), new pact, dare and the bell. It floats over the
 * page instead of resizing it, so nothing below jumps when it folds.
 */
export default function HomeFoldedBar({
  children,
  onCreatePact,
  onCreateDare,
  notificationCount,
  onNotificationsClick,
}: {
  /** The check-in pill. Without one the bar just leaves the space free. */
  children?: ReactNode
  onCreatePact?: () => void
  onCreateDare?: () => void
  notificationCount?: number
  onNotificationsClick?: () => void
}) {
  const folded = useFolded()
  return (
    <div
      role="group"
      aria-label="Quick actions"
      inert={!folded}
      data-folded={folded}
      data-tab-pinned
      className={`fixed inset-x-0 top-0 z-30 border-b border-[var(--hairline)] bg-[var(--paper)] pt-[env(safe-area-inset-top)] transition-[transform,visibility] duration-200 ease-out motion-reduce:transition-none ${
        folded ? 'visible translate-y-0' : 'invisible -translate-y-full'
      }`}
    >
      <div className="mx-auto flex h-[59px] max-w-md items-center pl-3.5 pr-1.5">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
          aria-label="Back to the top"
          className="cp-hit relative mr-2.5 flex shrink-0"
          style={{ ['--cp-hit' as string]: '10px' }}
        >
          <CircleMark size={26} />
        </button>
        <div className="mr-1 min-w-0 flex-1">{children}</div>
        <QuickCreateButtons onCreatePact={onCreatePact} onCreateDare={onCreateDare} still />
        <NotificationsButton count={notificationCount} onClick={onNotificationsClick} />
      </div>
    </div>
  )
}
