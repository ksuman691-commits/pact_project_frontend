'use client'

import { Check, ChevronLeft, X } from 'lucide-react'
import HeroMark from '@/components/brand/HeroMark'

/*
 * The look of the landing tops, carried into the create flows. The coloured
 * top holds the controls, the steps by name, and the live card of the thing
 * you're making, so every answer visibly lands on it. Questions sit below on
 * paper; the main button stays pinned at the bottom.
 */

const INK = '#17181D'

/** Orange for dares, blue for pacts, honey for circles: each flow wears its tab's shade, with ink on it. */
export type FlowTone = 'dare' | 'navy' | 'circle'

export function StepTrack({ tone, steps, current }: { tone: FlowTone; steps: string[]; current: number }) {
  const dare = tone === 'dare'
  const onColour = INK
  const offColour = tone === 'navy' ? 'rgba(23,24,29,0.66)' : 'rgba(23,24,29,0.82)'
  return (
    <ol className="flex items-center justify-center gap-1.5 max-[359px]:gap-1" aria-label={`Step ${current + 1} of ${steps.length}`}>
      {steps.map((label, i) => {
        const done = i < current
        const now = i === current
        return (
          <li key={label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true" className="h-[2px] w-3 rounded-full max-[359px]:w-1.5" style={{ background: done || now ? onColour : offColour, opacity: done || now ? 0.9 : 0.5 }} />}
            <span
              aria-current={now ? 'step' : undefined}
              className="flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors max-[359px]:px-2"
              style={
                now
                  ? { background: tone === 'navy' ? 'var(--navy)' : INK, color: dare ? 'var(--dare)' : tone === 'circle' ? 'var(--circles)' : '#FFFFFF' }
                  : done
                    ? { color: onColour, boxShadow: `inset 0 0 0 0.75px ${INK}` }
                    : { color: offColour, boxShadow: 'inset 0 0 0 0.75px rgba(23,24,29,0.25)' }
              }
            >
              {done ? <Check className="size-3" strokeWidth={3.2} aria-hidden="true" /> : <span className="tabular-nums">{i + 1}</span>}
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default function FlowHero({
  tone,
  steps,
  current,
  onBack,
  onExit,
  people,
  fill = false,
  smallMark = Boolean(people),
  children,
}: {
  tone: FlowTone
  steps: string[]
  current: number
  /** Left out on the first step. */
  onBack?: () => void
  onExit: () => void
  /** Who it's with (WithPeople), above the card. The big mark shrinks so its lines stay off the names. */
  people?: React.ReactNode
  /** The colour runs down to the footer and the card takes the whole space: the card is the step. */
  fill?: boolean
  /** The smaller mark, when words sit straight on the colour (it's always small above people). */
  smallMark?: boolean
  /** The live card. */
  children: React.ReactNode
}) {
  const dare = tone === 'dare'
  const roundBtn = 'flex size-10 shrink-0 items-center justify-center rounded-full transition active:scale-95'
  const btnStyle: React.CSSProperties = { background: 'rgba(255,255,255,0.6)', color: INK, boxShadow: `inset 0 0 0 0.75px ${INK}` }
  return (
    <section
      className={`relative isolate shrink-0 ${fill ? '!mb-0 flex grow flex-col' : ''} overflow-hidden rounded-b-[30px] px-4 pb-5 pt-[max(0.75rem,env(safe-area-inset-top))] text-[var(--ink)]`}
      style={{ background: dare ? 'var(--dare)' : tone === 'circle' ? 'var(--circles)' : 'var(--pacts-bg)' }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute -z-10" style={smallMark ? { right: -58, top: -66 } : { right: -70, top: -78 }}>
        <span className="cp-hero-float block">
          <HeroMark
            size={smallMark ? 132 : 200}
            color={dare ? '#FFA766' : tone === 'circle' ? '#FFDE85' : '#D9E5FF'}
            stroke="rgba(23,24,29,0.3)"
            ringColor="rgba(23,24,29,0.1)"
          />
        </span>
      </span>

      <div className="flex items-center gap-2">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Back" className={roundBtn} style={btnStyle}>
            <ChevronLeft className="size-5" strokeWidth={2.4} />
          </button>
        ) : (
          <span className="size-10 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <StepTrack tone={tone} steps={steps} current={current} />
        </div>
        <button type="button" onClick={onExit} aria-label="Close" className={roundBtn} style={btnStyle}>
          <X className="size-5" strokeWidth={2.4} />
        </button>
      </div>

      {people && <div className="mt-3.5">{people}</div>}
      <div className={`${people ? 'mt-3.5' : 'mt-4'} ${fill ? 'flex grow flex-col' : ''}`}>{children}</div>
    </section>
  )
}

/** Section label inside a step: short, sentence case. */
export function FlowLabel({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="text-[13px] font-bold text-[var(--ink)]">{children}</span>
      {hint && <span className="text-[12.5px] text-[var(--muted)]">{hint}</span>}
    </div>
  )
}

/** A row of choices that reads as one control. */
export function Segmented<T extends string | number>({
  tone,
  value,
  options,
  onChange,
  label,
}: {
  tone: FlowTone
  value: T | null
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  const dare = tone === 'dare'
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-full bg-[var(--card)] p-1" style={{ boxShadow: 'inset 0 0 0 0.75px var(--line)' }}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className="h-10 flex-1 rounded-full px-2 text-[13px] font-bold transition active:scale-[0.97]"
            style={on ? { background: tone === 'navy' ? 'var(--navy)' : INK, color: dare ? 'var(--dare)' : tone === 'circle' ? 'var(--circles)' : '#FFFFFF' } : { color: 'var(--ink)' }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** The button area pinned to the bottom of a step. */
export function FlowFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto bg-gradient-to-t from-[var(--paper)] from-70% to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
      {children}
    </div>
  )
}
