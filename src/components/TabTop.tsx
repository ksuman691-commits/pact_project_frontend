'use client'

import Link from 'next/link'
import HeroMark from '@/components/brand/HeroMark'
import { CountUp } from '@/components/CountUp'

export type TabTone = 'dare' | 'navy' | 'circle'

export interface TabStat {
  key: string
  label: string
  /** Null while loading. */
  value: number | null
  icon: React.ReactNode
  /** Background of the small icon disc. */
  iconBg: string
  /** Read out with the label. */
  hint?: string
  selected?: boolean
  /** Something here is waiting on you: a red dot. */
  alert?: boolean
  onSelect: () => void
}

const TONE = {
  circle: { bar: 'var(--circles)', text: '#FFFFFF', deep: 'var(--circles-deep)', disc: 'var(--circles)', onDisc: '#FFFFFF', edge: '#17181D' },
  navy: { bar: 'var(--navy)', text: '#FFFFFF', deep: 'var(--navy)', disc: 'var(--pact-btn)', onDisc: '#FFFFFF', edge: '#17181D' },
  dare: { bar: 'var(--dare)', text: 'var(--ink)', deep: 'var(--ink)', disc: 'var(--dare)', onDisc: 'var(--ink)', edge: '#B38600' },
} as const

/**
 * The slim top of Circles, Pacts and Dares (owner, 26 Dec 2026): a third of the old height. One
 * band in the tab's colour with the name, one line of news and the page's main action, which
 * stays the biggest thing on it; under it the three numbers as joined boxes. Everything touches:
 * no gaps, thin black lines between the parts. The mark turns while the page loads.
 */
export default function TabTop({ tone, title, line, busy = false, action, stats, ready = true, label }: {
  tone: TabTone
  title: string
  line: React.ReactNode
  busy?: boolean
  action?: { label: string; icon: React.ReactNode; href?: string; onClick?: () => void }
  stats?: TabStat[]
  ready?: boolean
  /** What a screen reader calls the three boxes. */
  label: string
}) {
  const t = TONE[tone]
  const dare = tone === 'dare'
  const className = 'cp-hero-cta group relative flex h-10 shrink-0 items-center gap-1.5 overflow-hidden rounded-full pl-1.5 pr-3.5 text-[15.5px] font-extrabold tracking-[-0.02em] shadow-[0_0_0_1.5px_#17181D,0_3px_0_1px_var(--edge)] transition active:translate-y-[2px] active:shadow-[0_0_0_1.5px_#17181D,0_1px_0_1px_var(--edge)]'
  const style = { background: dare ? 'var(--ink)' : '#FFFFFF', color: dare ? 'var(--dare)' : t.deep, ['--edge' as string]: t.edge }
  const inside = action && (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full transition-transform group-active:rotate-12 [&>svg]:size-[18px]" style={{ background: t.disc, color: t.onDisc }}>
        {action.icon}
      </span>
      {action.label}
    </>
  )
  return (
    <header className="border-b border-[var(--ink)]">
      <div className="flex items-center gap-2.5 px-3 pb-[7px] pt-1" style={{ background: t.bar, color: t.text }}>
        <span className={`flex size-[30px] shrink-0 items-center justify-center rounded-full ${dare ? 'bg-[var(--ink)]' : 'bg-white'}`}>
          <HeroMark size={18} busy={busy} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[21px] font-extrabold leading-[1.05] tracking-[-0.04em]" style={{ color: t.text }}>{title}</h1>
          <p className="truncate text-[12px] font-medium leading-[1.25]">{line}</p>
        </div>
        {action &&
          (action.href ? (
            <Link href={action.href} className={className} style={style}>{inside}</Link>
          ) : (
            <button type="button" onClick={action.onClick} className={className} style={style}>{inside}</button>
          ))}
      </div>
      {stats && (
        <div role="group" aria-label={label} className="grid grid-cols-3 divide-x divide-[var(--ink)] border-t border-[var(--ink)] bg-white">
          {stats.map((stat, i) => (
            <button
              key={stat.key}
              type="button"
              data-stat={stat.key}
              onClick={stat.onSelect}
              aria-pressed={Boolean(stat.selected)}
              aria-label={`${stat.label}${stat.hint ? ` (${stat.hint.toLowerCase()})` : ''}: ${stat.value ?? 'loading'}`}
              className="flex h-8 min-w-0 items-center justify-center gap-1 px-1 text-[12.5px] font-bold transition-colors"
              style={stat.selected ? { background: dare ? 'var(--ink)' : t.deep, color: '#FFFFFF' } : { color: 'var(--ink)' }}
            >
              <span className="relative flex size-[18px] shrink-0 items-center justify-center rounded-full [&>svg]:size-[11px]" style={{ background: stat.iconBg, boxShadow: 'inset 0 0 0 1px #17181D' }}>
                {stat.icon}
                {stat.alert && <span className="absolute -right-0.5 -top-0.5 size-[7px] rounded-full bg-[#E5363B] ring-1 ring-white" aria-hidden="true" />}
              </span>
              <span className="shrink-0 text-[16px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
                {stat.value == null ? '–' : <CountUp value={stat.value} ready={ready} delay={0.08 * i} />}
              </span>
              <span className="min-w-0 truncate">{stat.label}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  )
}

/** For someone with nothing here yet: how the page works, in the place of the three numbers. */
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

/** The name of a part of the list, as a thin strip: "Your move 2". */
export function TabLabel({ children, count, note }: { children: React.ReactNode; count?: number; note?: string }) {
  return (
    <h2 className="flex h-7 items-center gap-1.5 border-b border-[var(--ink)] bg-[#F3F4F6] px-3 text-[12.5px] font-extrabold">
      {children}
      {count != null && <span className="text-[var(--muted)]">{count}</span>}
      {note && <span className="font-semibold text-[var(--muted)]">· {note}</span>}
    </h2>
  )
}

/** A button that sits in the search row, split from it by a black line. */
export const tabCell = (on = false) => `flex h-11 shrink-0 items-center justify-center gap-1.5 border-l border-[var(--ink)] px-3 text-[13px] font-bold ${on ? 'bg-[var(--ink)] text-white' : 'bg-white text-[var(--ink)]'}`
