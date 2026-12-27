import React from 'react'

/**
 * What a panel holds; it sets the size of its title. The strips of a pact page's Comments, Weeks and People
 * are a light grey so the boxes stand apart on the white page (owner, 27 Dec 2026); the rows under them stay white.
 */
export type PanelTone = 'plain' | 'pact' | 'talk' | 'days' | 'people'

const STRIP: Record<PanelTone, string> = {
  plain: 'bg-white',
  pact: 'bg-white',
  talk: 'bg-[var(--panel-head)]',
  days: 'bg-[var(--panel-head)]',
  people: 'bg-[var(--panel-head)]',
}

/**
 * A list or a group of settings with a clear edge: the title sits on its own strip, the rows
 * under it are split by hairlines. Use it instead of a pale box with a heading inside.
 * A div, not a <section> (see Ticket).
 */
export default function Panel({
  title,
  sub,
  aside,
  children,
  tone = 'plain',
  level = 2,
  className = '',
}: {
  title: string
  /** A second line under the title. */
  sub?: React.ReactNode
  /** Small text or a button at the right of the title. */
  aside?: React.ReactNode
  /** Leave out for a strip on its own. */
  children?: React.ReactNode
  tone?: PanelTone
  /** 1 when the title is the page's own heading. */
  level?: 1 | 2
  className?: string
}) {
  const Heading = level === 1 ? 'h1' : 'h2'
  const size = tone === 'plain' ? 'min-h-[52px] py-2' : tone === 'pact' ? 'py-3' : 'min-h-[44px]'
  const text = tone === 'pact' ? 'line-clamp-2 text-[17px] leading-[1.2] tracking-[-0.0125em]' : tone === 'plain' ? 'text-[15px] leading-tight tracking-[-0.01em]' : 'text-[13.5px] leading-tight tracking-[-0.005em]'
  return (
    <div role="region" aria-label={title} className={`shrink-0 overflow-hidden rounded-[22px] border border-[var(--edge)] ${tone === 'talk' ? 'bg-white' : 'bg-[var(--card)]'} text-[var(--ink)] ${className}`}>
      <div className={`flex items-center justify-between gap-3 px-4 ${children ? 'border-b border-[var(--edge)]' : ''} ${size} ${STRIP[tone]}`}>
        <div className="min-w-0">
          <Heading className={`break-words font-extrabold ${text}`}>{title}</Heading>
          {sub && <p className="mt-0.5 text-[12.5px] font-semibold leading-snug opacity-85">{sub}</p>}
        </div>
        {aside}
      </div>
      {children && <div className="divide-y divide-[var(--hairline)]">{children}</div>}
    </div>
  )
}
