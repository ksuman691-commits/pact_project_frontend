'use client'

import { useState } from 'react'
import { MARK_PATH } from '@/lib/circleMark'

/**
 * The picture across the top of a circle's page. Until the owner adds one it's the Circles red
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
          <path d={MARK_PATH} fill="#EF5256" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" />
        </svg>
      )}
      {children}
    </div>
  )
}
