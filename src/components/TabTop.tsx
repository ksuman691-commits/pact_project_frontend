'use client'

import Link from 'next/link'
import HeroMark from '@/components/brand/HeroMark'

export type TabTone = 'dare' | 'navy' | 'circle'

export interface TabOption {
  key: string
  label: string
  /** Left out while loading. */
  count?: number | null
  /** Read out with the label. */
  hint?: string
  selected: boolean
  /** Something new or waiting in here: a red dot. */
  alert?: boolean
  onSelect: () => void
}

const TONE = {
  circle: { bar: 'var(--circles)', text: '#FFFFFF', deep: 'var(--circles-deep)', disc: 'var(--circles)', onDisc: '#FFFFFF' },
  navy: { bar: 'var(--navy)', text: '#FFFFFF', deep: 'var(--navy)', disc: 'var(--navy)', onDisc: '#FFFFFF' },
  dare: { bar: 'var(--dare)', text: 'var(--ink)', deep: 'var(--ink)', disc: 'var(--dare)', onDisc: 'var(--ink)' },
} as const

/**
 * The slim top of Circles, Pacts and Dares (owner, 26 Dec 2026, option C): 84px in all. One band in
 * the tab's colour with the name, one line of news and the page's main action, then one row that
 * holds both what the list shows (the tabs) and the search. The list starts right under it, so a
 * whole card fits between here and the bottom bar: --cp-card-max in globals.css counts on the 84.
 * The mark turns while the page loads.
 */
export default function TabTop({ tone, title, line, busy = false, action, tabs, tools, label }: {
  tone: TabTone
  title: string
  line: React.ReactNode
  busy?: boolean
  action?: { label: string; icon: React.ReactNode; href?: string; onClick?: () => void }
  tabs?: TabOption[]
  /** Icon buttons at the end of the tab row (`tabTool`): search, sort. */
  tools?: React.ReactNode
  /** What a screen reader calls the tab row. */
  label: string
}) {
  const t = TONE[tone]
  const dare = tone === 'dare'
  // The pill is 36px; the tap area is the whole height of the band.
  const className = 'group flex h-full shrink-0 items-center pl-1'
  const style = { background: dare ? 'var(--ink)' : '#FFFFFF', color: dare ? 'var(--dare)' : t.deep }
  const inside = action && (
    <span className="cp-hero-cta relative flex h-9 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full pl-[5px] pr-3.5 text-[15px] font-extrabold tracking-[-0.02em] shadow-[inset_0_0_0_1.5px_#17181D] transition group-active:scale-[0.97]" style={style}>
      <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full transition-transform group-active:rotate-12 [&>svg]:size-[17px]" style={{ background: t.disc, color: t.onDisc }}>
        {action.icon}
      </span>
      {action.label}
    </span>
  )
  return (
    <header className="border-b border-[var(--ink)]">
      <div className="flex h-[42px] items-center gap-2.5 pl-3 pr-2" style={{ background: t.bar, color: t.text }}>
        <span className={`flex size-[30px] shrink-0 items-center justify-center rounded-full ${dare ? 'bg-[var(--ink)]' : 'bg-white'}`}>
          <HeroMark size={18} busy={busy} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[20px] font-extrabold leading-[21px] tracking-[-0.04em]" style={{ color: t.text }}>{title}</h1>
          <p className="truncate text-[12px] font-medium leading-[15px]">{line}</p>
        </div>
        {action &&
          (action.href ? (
            <Link href={action.href} className={className}>{inside}</Link>
          ) : (
            <button type="button" onClick={action.onClick} className={className}>{inside}</button>
          ))}
      </div>
      {tabs && (
        <div className="flex h-[41px] items-stretch border-t border-[var(--ink)] bg-white text-[var(--ink)]">
          {/* Shares the width by what each tab says; on a very narrow phone the row slides. */}
          <div role="group" aria-label={label} className="flex min-w-0 flex-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onSelect}
                aria-pressed={tab.selected}
                aria-label={`${tab.label}${tab.count != null ? `, ${tab.count}` : ''}${tab.hint ? `. ${tab.hint}` : ''}`}
                className={`relative flex flex-auto items-center justify-center gap-1 whitespace-nowrap px-2 text-[13px] ${tab.selected ? 'font-extrabold' : 'font-semibold text-[var(--muted)]'}`}
                style={tab.selected ? { boxShadow: `inset 0 -3px 0 ${t.deep}` } : undefined}
              >
                {tab.alert && <span className="size-[7px] shrink-0 rounded-full bg-[#E5363B]" aria-hidden="true" />}
                {tab.label}
                {tab.count != null && <span className="tabular-nums">{tab.count}</span>}
              </button>
            ))}
          </div>
          {tools}
        </div>
      )}
    </header>
  )
}

/** For someone with nothing here yet: how the page works, in the place of the tabs. */
export function TabSteps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="grid grid-cols-3 divide-x divide-[var(--ink)] border-b border-[var(--ink)] bg-white" aria-label="How it works">
      {steps.map((step, i) => (
        <li key={step.title} className="flex min-w-0 flex-col px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-[13px] font-extrabold leading-tight">
            <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[11px] text-white">{i + 1}</span>
            <span className="min-w-0 truncate">{step.title}</span>
          </span>
          <span className="mt-1 text-[11.5px] leading-snug text-[var(--muted)]">{step.body}</span>
        </li>
      ))}
    </ol>
  )
}

/** The name of a part of the list, as a thin strip: "Didn't finish 2". */
export function TabLabel({ children, count, note }: { children: React.ReactNode; count?: number; note?: string }) {
  return (
    <h2 className="flex h-7 items-center gap-1.5 border-b border-[var(--ink)] bg-[#F3F4F6] px-3 text-[12.5px] font-extrabold">
      {children}
      {count != null && <span className="text-[var(--muted)]">{count}</span>}
      {note && <span className="font-semibold text-[var(--muted)]">· {note}</span>}
    </h2>
  )
}

/** An icon button at the end of the tab row, split from it by a black line. */
export const tabTool = 'flex w-11 shrink-0 items-center justify-center border-l border-[var(--ink)] bg-white text-[var(--ink)] active:bg-[#F3F4F6] [&>svg]:size-[19px]'
