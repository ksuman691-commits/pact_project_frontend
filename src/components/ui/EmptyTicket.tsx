import React from 'react'
import CircleMark from '@/components/brand/CircleMark'
import Ticket, { type TicketTone } from '@/components/ui/Ticket'

/** An empty page or list: says what belongs here and gives the one next step. */
export default function EmptyTicket({
  tone,
  title,
  body,
  icon,
  animateKey,
  children,
  className,
}: {
  tone: TicketTone
  title: string
  body?: React.ReactNode
  /** Instead of the CirclePact mark. */
  icon?: React.ReactNode
  /** Changes when the list does, so the mark draws itself again. */
  animateKey?: string
  children?: React.ReactNode
  className?: string
}) {
  return (
    <Ticket
      className={className}
      tone={tone}
      top={
        <div className="flex h-[112px] items-center justify-center">
          <span className="flex size-[76px] items-center justify-center rounded-full border border-[var(--edge-btn)] bg-white text-[var(--ink)]">
            {icon ?? <CircleMark key={animateKey} size={46} animation="draw" />}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center px-6 pb-6 pt-6 text-center">
        <h2 className="text-balance text-[19px] font-extrabold leading-[1.15] tracking-[-0.015em]">{title}</h2>
        {body && <p className="mt-2 text-[13px] leading-[1.5] text-[var(--muted)]">{body}</p>}
        {children && <div className="mt-5 flex w-full flex-col items-center gap-2">{children}</div>}
      </div>
    </Ticket>
  )
}
