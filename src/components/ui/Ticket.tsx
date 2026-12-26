import React from 'react'

export type TicketTone = 'dare' | 'circle' | 'pact' | 'ink' | 'over'

const TOP: Record<TicketTone, string> = {
  dare: 'bg-[var(--dare)] text-[var(--ink)]',
  circle: 'bg-[var(--circles)] text-[var(--ink)]',
  pact: 'bg-[var(--pacts-bg)] text-[var(--ink)]',
  ink: 'bg-[var(--navy)] text-white',
  // Something that ended badly or was taken away: calm grey, never red.
  over: 'bg-[#E3E6EB] text-[var(--ink)]',
}

/**
 * A ticket: a solid top in the colour of what it's about (orange dares, butter circles, blue
 * pacts), a torn edge, then the detail. Use it for one thing worth stopping at: a dare's
 * steps, this week in a circle, an invite, an empty page. Lists of rows use Panel.
 *
 * It's a div on purpose: globals.css puts a line and padding between neighbouring <section>s.
 */
export default function Ticket({
  tone,
  top,
  children,
  label,
  className = '',
}: {
  tone: TicketTone
  top: React.ReactNode
  children?: React.ReactNode
  /** What a screen reader calls this block. */
  label?: string
  className?: string
}) {
  const notch = 'absolute -top-[9px] size-[18px] rounded-full border border-[var(--edge-btn)] bg-[var(--paper)]'
  return (
    <div role={label ? 'region' : undefined} aria-label={label} className={`overflow-hidden rounded-[22px] border border-[var(--edge)] bg-[var(--card)] text-[var(--ink)] ${className}`}>
      <div className={TOP[tone]}>{top}</div>
      {children != null && (
        <>
          {/* The torn edge: a notch each side and a dashed line between them. */}
          <div className="relative h-0" aria-hidden="true">
            <span className="absolute inset-x-4 top-0 border-t border-dashed border-[rgba(23,24,29,0.5)]" />
            <span className={`${notch} -left-[10px]`} />
            <span className={`${notch} -right-[10px]`} />
          </div>
          {children}
        </>
      )}
    </div>
  )
}
