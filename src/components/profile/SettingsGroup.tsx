'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

/*
 * The building blocks of Edit profile: a titled card of rows split by hairlines. Every row on the
 * page is one of these, so they all line up.
 */

export function SettingsGroup({ title, note, children }: { title?: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-7">
      {title && <h2 className="mb-2.5 px-1 text-[15px] font-extrabold leading-tight tracking-[-0.0075em] text-[var(--ink)]">{title}</h2>}
      <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-[var(--card)]">{children}</div>
      {note && <p className="mt-2 px-1 text-[12.5px] leading-snug text-[var(--muted)]">{note}</p>}
    </div>
  )
}

interface RowProps {
  icon: React.ReactNode
  title: string
  sub?: React.ReactNode
  /** Shown at the right: the current value, or a small mark. */
  value?: React.ReactNode
  danger?: boolean
}

function RowBody({ icon, title, sub, value, danger, arrow }: RowProps & { arrow?: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full [&>svg]:size-[17px]"
        style={danger ? { background: '#FDECEA', color: '#B42318' } : { background: '#ECEEF2', color: 'var(--ink)' }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold leading-snug" style={{ color: danger ? '#B42318' : 'var(--ink)' }}>{title}</span>
        {sub && <span className="block break-words text-[12.5px] leading-snug text-[var(--muted)]">{sub}</span>}
      </span>
      {value && <span className="shrink-0 text-[13px] font-semibold text-[var(--muted)]">{value}</span>}
      {arrow && <ChevronRight className="-mr-1 size-5 shrink-0 text-[var(--muted)]" aria-hidden="true" />}
    </>
  )
}

const ROW = 'flex min-h-[62px] w-full items-center gap-3 px-4 py-2.5 text-left'

/** A row that shows something you can't change here. */
export function SettingsInfo(props: RowProps) {
  return <div className={ROW}><RowBody {...props} /></div>
}

/** A full https:// address opens outside the app. */
export function SettingsLink({ href, ...row }: RowProps & { href: string }) {
  if (href.startsWith('https://')) {
    return <a href={href} target="_blank" rel="noopener noreferrer" className={`${ROW} active:bg-[var(--card-muted)]`}><RowBody {...row} arrow /></a>
  }
  return <Link href={href} className={`${ROW} active:bg-[var(--card-muted)]`}><RowBody {...row} arrow /></Link>
}

export function SettingsButton({ onClick, expanded, arrow, disabled, ...row }: RowProps & { onClick: () => void; expanded?: boolean; arrow?: boolean; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-expanded={expanded} className={`${ROW} active:bg-[var(--card-muted)]`}>
      <RowBody {...row} arrow={arrow} />
    </button>
  )
}

/** A whole-row switch. `on` is undefined until the server has answered. */
export function SettingsSwitch({ icon, title, sub, on, busy, onToggle }: { icon?: React.ReactNode; title: string; sub?: string; on: boolean | undefined; busy?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      disabled={on === undefined || busy}
      onClick={onToggle}
      className={`flex w-full items-center px-4 text-left ${icon ? 'min-h-[62px] gap-3 py-2.5' : 'gap-4 py-3.5'}`}
    >
      {icon && <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#ECEEF2] text-[var(--ink)] [&>svg]:size-[17px]">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold leading-snug text-[var(--ink)]">{title}</span>
        {sub != null && <span className="mt-0.5 block min-h-[18px] text-[12.5px] leading-snug text-[var(--muted)]">{sub}</span>}
      </span>
      <span aria-hidden="true" className="relative h-[30px] w-[50px] shrink-0 rounded-full" style={{ background: on ? 'var(--navy)' : '#CDD1D8', opacity: on === undefined ? 0.5 : 1 }}>
        <span className="absolute top-[3px] size-6 rounded-full bg-white" style={{ left: on ? 23 : 3, boxShadow: '0 1px 2px rgba(23,24,29,0.3)' }} />
      </span>
    </button>
  )
}
