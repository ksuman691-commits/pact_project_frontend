import React from 'react'

/** The colour of a panel's title strip. `pact` is solid and carries the page's subject; `talk` (comments) is white all over; the rest are tints. */
export type PanelTone = 'plain' | 'pact' | 'talk' | 'days' | 'people'

const STRIP: Record<PanelTone, string> = {
  plain: 'bg-[var(--card-muted)]',
  pact: 'bg-[var(--navy)] text-white',
  talk: 'bg-white',
  days: 'bg-[#F6E2B8]',
  people: 'bg-[#D3EBDB]',
}

/**
 * A list or a group of settings with a clear edge: the title sits on its own strip, the rows
 * under it are split by hairlines. Use it instead of a pale box with a heading inside.
 * Several on one page get a `tone` each, so the parts are told apart by colour.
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
  const text = tone === 'pact' ? 'line-clamp-2 text-[20px] leading-[1.2] tracking-[-0.025em]' : tone === 'plain' ? 'text-[17px] leading-tight tracking-[-0.02em]' : 'text-[15px] leading-tight tracking-[-0.01em]'
  return (
    <div role="region" aria-label={title} className={`shrink-0 overflow-hidden rounded-[22px] border-[1.5px] border-[var(--ink)] ${tone === 'talk' ? 'bg-white' : 'bg-[var(--card)]'} text-[var(--ink)] ${className}`}>
      <div className={`flex items-center justify-between gap-3 px-4 ${children ? 'border-b-[1.5px] border-[var(--ink)]' : ''} ${size} ${STRIP[tone]}`}>
        <div className="min-w-0">
          <Heading className={`break-words font-extrabold ${tone === 'pact' ? 'text-white' : ''} ${text}`}>{title}</Heading>
          {sub && <p className="mt-0.5 text-[13.5px] font-semibold leading-snug opacity-85">{sub}</p>}
        </div>
        {aside}
      </div>
      {children && <div className="divide-y divide-[var(--hairline)]">{children}</div>}
    </div>
  )
}
