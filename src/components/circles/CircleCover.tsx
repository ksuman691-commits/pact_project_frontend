'use client'

import { useState } from 'react'
import { MARK_PATH } from '@/lib/circleMark'

/**
 * The picture across the top of a circle's page. Until the owner adds one it's the Circles butter
 * with the mark set into it, like the top of the Circles tab.
 */
export default function CircleCover({ url, className = '', children }: { url?: string | null; className?: string; children?: React.ReactNode }) {
  // Remembers which link broke, so a new cover isn't hidden by the old one's failure.
  const [broken, setBroken] = useState<string | null>(null)
  const shown = url && broken !== url ? url : null
  return (
    <div className={`relative isolate overflow-hidden bg-[var(--circles)] ${className}`}>
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="" onError={() => setBroken(shown)} className="absolute inset-0 -z-10 size-full object-cover" />
      ) : (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -z-10" style={{ right: '-9%', top: '-34%', height: '150%' }} aria-hidden="true">
          <path d={MARK_PATH} fill="#DDE5F5" stroke="rgba(23,24,29,0.3)" strokeWidth="0.5" />
        </svg>
      )}
      {children}
    </div>
  )
}
