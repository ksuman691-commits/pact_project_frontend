'use client'

import { Plus } from 'lucide-react'

const INK = '#17181D'

/** One optional thing on the last step of a new pact: a line that opens, or a switch, in one card with the others. */
export default function ExtraRow({ icon, title, sub, on, onToggle, open, onOpen, dark = false, children }: { icon: React.ReactNode; title: string; sub: React.ReactNode; /** With onToggle: a switch. */ on?: boolean; onToggle?: () => void; /** With onOpen: a line that opens. */ open?: boolean; onOpen?: () => void; dark?: boolean; children?: React.ReactNode }) {
  const words = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full text-[17px] font-bold" style={dark ? { background: '#FFFFFF', color: 'var(--navy)', boxShadow: `0 0 0 1.5px ${INK}` } : { background: '#E8E2D4', color: INK }} aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-[15.5px] font-bold">{title}</span>
        <span className={`mt-px block text-[13px] leading-snug ${dark ? 'text-[#DCE3F7]' : 'text-[var(--muted)]'}`}>{sub}</span>
      </span>
    </>
  )
  return (
    <div className={`px-3.5 py-3 ${dark ? 'bg-[var(--navy)] text-white' : ''}`}>
      {onToggle ? (
        <div className="flex min-h-11 items-center gap-3">
          {words}
          <button type="button" role="switch" aria-checked={Boolean(on)} aria-label={title} onClick={onToggle} className="cp-hit relative h-8 w-[52px] shrink-0 rounded-full transition-colors" style={{ background: on ? (dark ? '#FFFFFF' : 'var(--navy)') : '#D4CBB8', boxShadow: `inset 0 0 0 1.5px ${INK}` }}>
            <span className="absolute top-1 size-6 rounded-full transition-[left]" style={{ left: on ? 24 : 4, background: on && dark ? 'var(--navy)' : '#FFFFFF', boxShadow: `0 0 0 1.5px ${INK}` }} />
          </button>
        </div>
      ) : (
        <button type="button" onClick={onOpen} aria-expanded={Boolean(open)} className="flex min-h-11 w-full items-center gap-3">
          {words}
          <Plus className={`size-5 shrink-0 text-[var(--navy)] transition-transform ${open ? 'rotate-45' : ''}`} strokeWidth={2.6} aria-hidden="true" />
        </button>
      )}
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}
