import React from 'react'

/**
 * A list or a group of settings with a clear edge: the title sits on its own strip, the rows
 * under it are split by hairlines. Use it instead of a pale box with a heading inside.
 * A div, not a <section> (see Ticket).
 */
export default function Panel({
  title,
  aside,
  children,
  className = '',
}: {
  title: string
  /** Small text or a button at the right of the title. */
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div role="region" aria-label={title} className={`overflow-hidden rounded-[22px] border-[1.5px] border-[var(--ink)] bg-[var(--card)] text-[var(--ink)] ${className}`}>
      <div className="flex min-h-[52px] items-center justify-between gap-3 border-b-[1.5px] border-[var(--ink)] bg-[var(--card-muted)] px-4 py-2">
        <h2 className="text-[17px] font-extrabold leading-tight tracking-[-0.02em]">{title}</h2>
        {aside}
      </div>
      <div className="divide-y divide-[var(--hairline)]">{children}</div>
    </div>
  )
}
