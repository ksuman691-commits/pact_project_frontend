'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Plus, Shuffle, X } from 'lucide-react'
import CircleMark from '@/components/brand/CircleMark'
import { pillClass, RuleRow, TearLine, WriteBox } from '@/components/flow/WriteCard'
import { IDEAS, type Frequency } from '@/lib/pactSentence'
import { rhythmPlan } from '@/lib/pactRhythm'
import type { OccasionStarter } from '@/services/api'

export const PACT_TEXT_MAX = 120
// Short ones, so each fits on a line. Shuffle has the longer list.
const QUICK_IDEAS = ['learn Tamil every day', 'no phone after 10 pm', 'run 5 km every morning']
const IDEA_FITS = ['[@media(max-height:660px)]:hidden', '[@media(max-height:690px)]:hidden', '[@media(max-height:760px)]:hidden']
const EVERY: { value: Frequency; label: string; hint: string }[] = [
  { value: 'Every day', label: 'Daily', hint: 'Every day' },
  { value: 'Every morning', label: 'Morning', hint: 'Every morning' },
  { value: 'Every night', label: 'Night', hint: 'Every night' },
  { value: 'Every week', label: 'Weekly', hint: 'Once a week' },
]
const DAY_OPTIONS = [7, 14, 21, 30, 60]
const WEEK_OPTIONS = [14, 28, 42, 56, 84]
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export interface PactRules {
  frequency: Frequency
  onFrequency: (f: Frequency) => void
  days: number
  onDays: (n: number) => void
  /** A date written in the sentence ("by 26 Jan"), offered as a length. */
  deadline: { days: number; label: string } | null
  /** YYYY-MM-DD. */
  start: string
  today: string
  tomorrow: string
  nextMonday: string
  maxStart: string
  /** null is today. */
  onStart: (iso: string | null) => void
}

interface Props {
  text: string
  onText: (value: string) => void
  boxRef: React.RefObject<HTMLTextAreaElement | null>
  typing: boolean
  /** The person it's with is named above the card, which leaves less room. */
  withPeople: boolean
  /** Who sees it, small in the corner. */
  audience: string | null
  /** A first pact: one line of advice until they write. */
  hint: string | null
  rules: PactRules
  occasion: { topic: string; title: string; when: string } | null
  /** Hashtags typed in the sentence move out of it; they show here so they don't seem to vanish. */
  topics: string[]
  onClearOccasion: () => void
  starter: OccasionStarter | null
  onStarter: (o: OccasionStarter, example?: string) => void
}

/** The What step of a new pact: the promise is written on the card, with its rules under the tear line. */
export default function PactWriteCard({ text, onText, boxRef, typing, withPeople, audience, hint, rules, occasion, topics, onClearOccasion, starter, onStarter }: Props) {
  const [ideaIndex, setIdeaIndex] = useState(0)
  const [other, setOther] = useState<string | null>(null)
  // Typing another length brings the keyboard up too. The rules must not go away then: the box
  // being typed in would go with them, which closes the keyboard, which brings the box back...
  const typingDays = typing && other != null
  const daysBox = useRef<HTMLLabelElement>(null)
  useEffect(() => {
    if (typingDays) daysBox.current?.scrollIntoView({ block: 'nearest' })
  }, [typingDays])
  const written = Boolean(text.trim())
  const weekly = rules.frequency === 'Every week'
  const plan = rhythmPlan(rules.frequency, rules.days)
  const base = weekly ? WEEK_OPTIONS : DAY_OPTIONS
  // A length that isn't one of the five (typed, "Other", or a date) takes the last one's place.
  const lengths = base.includes(rules.days) ? base : [...base.slice(0, 4), rules.days].sort((a, b) => a - b)
  const lengthLabel = (n: number) => (!weekly ? String(n) : n % 7 === 0 ? String(n / 7) : `${n}d`)
  const picked = rules.start !== rules.today && rules.start !== rules.tomorrow && rules.start !== rules.nextMonday
  const dayName = (iso: string, long = false) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' })
  const startDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })

  const shuffle = () => {
    const next = IDEAS[ideaIndex % IDEAS.length] === text ? ideaIndex + 1 : ideaIndex
    onText(IDEAS[next % IDEAS.length])
    setIdeaIndex(next + 1)
  }

  return (
    <div className="mx-auto flex w-full max-w-md grow flex-col rounded-[28px] bg-white px-[18px] py-[18px] text-[var(--ink)]" style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }}>
      <div className="flex items-center gap-2">
        <p className="flex shrink-0 items-center gap-1.5 text-[13.5px] font-bold text-[var(--navy)]">
          <CircleMark size={16} />
          I will
        </p>
        {audience && <span className="ml-auto min-w-0 truncate rounded-full bg-[#E9EEF8] px-2.5 py-1 text-[12.5px] font-bold text-[var(--pacts-ink)]">{audience}</span>}
      </div>

      <WriteBox tone="paper" value={text} onChange={onText} max={PACT_TEXT_MAX} placeholder="Tap here and write your pact" label="Your pact" typing={typing} boxRef={boxRef} />

      {topics.length > 0 && <p className="mt-1 truncate text-[13px] font-bold text-[var(--navy)]">{topics.map((t) => `#${t}`).join(' ')}</p>}

      {hint && !written && !typing && <p className="mt-1 text-[13px] leading-snug text-[var(--muted)]">{hint}</p>}

      {occasion && (
        <div className="mt-2 flex items-center gap-2 rounded-full bg-[#E9EEF8] pl-3.5 text-[12.5px] font-bold text-[var(--pacts-ink)]">
          <span className="min-w-0 flex-1 truncate">
            #{occasion.topic} · {occasion.when}
          </span>
          <button type="button" onClick={onClearOccasion} aria-label={`Not for ${occasion.title}`} className="flex size-11 shrink-0 items-center justify-center rounded-full">
            <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
          </button>
        </div>
      )}

      {!written && !typing && !occasion && starter ? (
        // An occasion (New Year, say) leads the ideas: its words, its dates, their pact.
        <div className="mt-2">
          <p className="text-[13px] font-bold text-[var(--navy)]">{starter.prompt}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {starter.examples.slice(0, 3).map((example, i) => (
              <button key={example} type="button" onClick={() => onStarter(starter, example)} className={`min-h-11 rounded-full border border-[#B9C6E8] px-4 text-[13px] font-semibold active:scale-95 ${i === 2 ? '[@media(max-height:800px)]:hidden' : ''}`}>
                {example}
              </button>
            ))}
            <button type="button" onClick={() => onStarter(starter)} className="min-h-11 rounded-full border border-[var(--navy)] px-4 text-[13px] font-bold text-[var(--navy)] active:scale-95">
              {starter.pact_start ? `Write mine for ${dayName(starter.pact_start)}` : 'Write mine'}
            </button>
          </div>
        </div>
      ) : (
        !written &&
        !typing &&
        !occasion && (
          <div className={`mt-2 flex flex-col items-start gap-2 ${withPeople || hint ? '[@media(max-height:860px)]:hidden' : ''}`}>
            {QUICK_IDEAS.map((idea, i) => (
              <button key={idea} type="button" onClick={() => onText(idea)} className={`min-h-11 rounded-full border border-[#B9C6E8] px-4 text-[13px] font-semibold active:scale-95 ${IDEA_FITS[i]}`}>
                {capital(idea)}
              </button>
            ))}
          </div>
        )
      )}

      {/* On a short phone an occasion's own ideas take Shuffle's place, so the rules stay in sight. */}
      <div className={`mt-2 flex items-center justify-between gap-3 ${typingDays ? 'hidden' : ''} ${!written && !typing && !occasion && starter ? '[@media(max-height:800px)]:hidden' : ''}`}>
        <button type="button" onClick={shuffle} className="flex h-11 items-center gap-1.5 rounded-full bg-[var(--navy)] px-4 text-[13px] font-bold text-white active:scale-95">
          <Shuffle className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {written ? 'Shuffle again' : 'Shuffle a pact'}
        </button>
        <span className="text-[12.5px] font-semibold tabular-nums text-[var(--muted)]">
          {text.length}/{PACT_TEXT_MAX}
        </span>
      </div>

      {(!typing || typingDays) && (
        <>
          <TearLine tone="paper" />
          {/* What the picks below add up to, in one plain sentence. */}
          <div className="mb-2.5" aria-live="polite">
            <h2 className="text-[14px] font-extrabold leading-tight tracking-[-0.005em] text-[var(--navy)]">{plan.title}</h2>
            <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-[var(--muted)]">{plan.body}</p>
          </div>
          <div className="flex flex-col gap-2">
            {!typing && <RuleRow tone="paper" fit name="Post" label="How often you post" value={rules.frequency} options={EVERY} onChange={rules.onFrequency} />}
            {other != null ? (
              <label ref={daysBox} className="flex scroll-my-24 items-center gap-2">
                <span className="w-[52px] shrink-0 text-[13.5px] font-bold">Days</span>
                <span className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 shadow-[inset_0_0_0_2px_var(--navy)]">
                  <input
                    autoFocus
                    value={other}
                    inputMode="numeric"
                    enterKeyHint="done"
                    aria-label="Number of days, up to 365"
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 3)
                      setOther(v)
                      const n = Number(v)
                      if (n >= 1 && n <= 365) rules.onDays(n)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur()
                    }}
                    onBlur={() => setOther(null)}
                    placeholder="45"
                    className="min-w-0 flex-1 bg-transparent text-[16px] font-bold outline-none focus-visible:outline-none"
                  />
                  <span className="shrink-0 text-[13px] font-bold text-[var(--muted)]">up to 365</span>
                </span>
              </label>
            ) : (
              <RuleRow
                tone="paper"
                name={weekly ? 'Weeks' : 'Days'}
                label="For how long"
                value={rules.days}
                options={lengths.map((n) => ({ value: n, label: lengthLabel(n), hint: weekly && n % 7 === 0 ? `${n / 7} weeks` : `${n} days` }))}
                onChange={rules.onDays}
                extra={
                  <button type="button" onClick={() => setOther('')} aria-label="Another number of days" className={`flex flex-1 items-center justify-center ${pillClass('paper', false)}`}>
                    <Plus className="size-4" strokeWidth={2.6} aria-hidden="true" />
                  </button>
                }
              />
            )}
            {!typing && rules.deadline && !occasion && rules.deadline.days !== rules.days && (
              <button type="button" onClick={() => rules.onDays(rules.deadline!.days)} className="min-h-11 self-start text-[13px] font-bold text-[var(--navy)] underline underline-offset-4">
                Make it end on {rules.deadline.label} ({rules.deadline.days} days)
              </button>
            )}
            {!typing && !occasion && (
              <RuleRow
                tone="paper"
                fit
                name="Starts"
                label="Starts"
                value={rules.start}
                options={[
                  { value: rules.today, label: 'Today' },
                  { value: rules.tomorrow, label: 'Tomorrow' },
                  ...(rules.nextMonday !== rules.tomorrow ? [{ value: rules.nextMonday, label: startDay(rules.nextMonday), hint: dayName(rules.nextMonday, true) }] : []),
                ]}
                onChange={(iso) => rules.onStart(iso === rules.today ? null : iso)}
                extra={
                  <span className={`relative flex flex-auto items-center justify-center px-1 ${pillClass('paper', picked)}`}>
                    {picked ? dayName(rules.start) : <CalendarDays className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />}
                    <input type="date" min={rules.today} max={rules.maxStart} value={rules.start} onChange={(e) => rules.onStart(e.target.value || null)} aria-label="Pick a start date" className="absolute inset-0 cursor-pointer opacity-0" />
                  </span>
                }
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
