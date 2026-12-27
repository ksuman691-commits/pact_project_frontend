'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import HeroMark from '@/components/brand/HeroMark'
import { useAuthStore } from '@/store/auth'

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

/** The one place a tab's own colour shows: the line under its open tab. */
const LINE: Record<TabTone, string> = { circle: 'var(--circles-line)', navy: 'var(--pacts-line)', dare: 'var(--dare-line)' }

/**
 * The slim top of Circles, Pacts and Dares (owner, 26 Dec 2026): 84px in all, white, with a navy name
 * and button. The name, one line of news and the page's main action, then one row that holds both
 * what the list shows (the tabs) and the search. The list starts right under it, so a
 * whole card fits between here and the bottom bar: --cp-card-max in globals.css counts on the 84.
 * The name scrolls away with the page and the tab row stays (27 Dec 2026), so you always see which list
 * you swiped to. That costs a card nothing: it was sized for the whole 84px.
 * The mark ticks while the page's list loads for the first time (`busy`). Pass isLoading, not
 * isFetching: a quiet refresh in the background shouldn't set the logo off.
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
  const isInitialized = useAuthStore((state) => state.isInitialized)
  // Swiped to a tab that's off the side of a narrow phone's row: bring it in.
  const rowRef = useRef<HTMLDivElement>(null)
  const selected = tabs?.find((tab) => tab.selected)?.key
  useEffect(() => {
    const row = rowRef.current
    const tab = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && tab && row.scrollWidth > row.clientWidth + 1) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
  }, [selected])
  // The pill is 36px; the tap area is the whole height of the band.
  const className = 'group flex h-full shrink-0 items-center pl-1'
  const inside = action && (
    <span className="cp-hero-cta relative flex h-9 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full bg-[var(--navy)] pl-2.5 pr-3.5 text-[13px] font-semibold text-white transition group-active:scale-[0.97]">
      <span className="flex shrink-0 [&>svg]:size-[17px]">{action.icon}</span>
      {action.label}
    </span>
  )
  return (
    <header data-tab-top className="sticky top-[calc(env(safe-area-inset-top)-46px)] z-30 border-b border-[var(--edge)] bg-white">
      <div className="flex h-[46px] items-center gap-2.5 bg-white pl-3 pr-2.5">
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-[var(--edge)] bg-white">
          <HeroMark size={18} busy={busy || !isInitialized} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-bold leading-[21px] tracking-[-0.01em]" style={{ color: 'var(--navy)' }}>{title}</h1>
          <p className="truncate text-[12px] font-medium leading-[17px] text-[var(--muted)]">{line}</p>
        </div>
        {action &&
          (action.href ? (
            <Link href={action.href} className={className}>{inside}</Link>
          ) : (
            <button type="button" onClick={action.onClick} className={className}>{inside}</button>
          ))}
      </div>
      {tabs && (
        <div className="flex h-[38px] items-stretch bg-white">
          {/* Shares the width by what each tab says; on a very narrow phone the row slides. */}
          <div ref={rowRef} role="group" aria-label={label} className="relative flex min-w-0 flex-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onSelect}
                aria-pressed={tab.selected}
                aria-label={`${tab.label}${tab.count != null ? `, ${tab.count}` : ''}${tab.hint ? `. ${tab.hint}` : ''}`}
                className={`relative flex flex-auto items-center justify-center gap-1 whitespace-nowrap px-2 text-[12.5px] ${tab.selected ? 'font-semibold text-[var(--navy)]' : 'font-medium text-[var(--muted)]'}`}
              >
                {tab.alert && <span className="size-[7px] shrink-0 rounded-full bg-[#E5363B]" aria-hidden="true" />}
                {tab.label}
                {tab.count != null && <span className="tabular-nums">{tab.count}</span>}
                {tab.selected && <span className="absolute inset-x-[18%] bottom-0 h-[3px] rounded-t-full" style={{ background: LINE[tone] }} aria-hidden="true" />}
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
    <ol className="grid grid-cols-3 divide-x divide-[var(--edge)] border-b border-[var(--edge)] bg-white" aria-label="How it works">
      {steps.map((step, i) => (
        <li key={step.title} className="flex min-w-0 flex-col px-2.5 py-2">
          <span className="flex items-center gap-1.5 text-[12.5px] font-extrabold leading-tight">
            <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-[11px] text-white">{i + 1}</span>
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
    <h2 className="flex h-7 items-center gap-1.5 border-b border-[var(--edge)] bg-[#F3F4F6] px-3 text-[12.5px] font-semibold">
      {children}
      {count != null && <span className="text-[var(--muted)]">{count}</span>}
      {note && <span className="font-semibold text-[var(--muted)]">· {note}</span>}
    </h2>
  )
}

/** An icon button at the end of the tab row, beside the tabs. */
export const tabTool = 'flex w-11 shrink-0 items-center justify-center text-[var(--ink)] active:bg-black/5 [&>svg]:size-[19px]'
