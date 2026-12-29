'use client'

import { useLayoutEffect, useRef } from 'react'

/*
 * The parts of a card you write on, shared by Send a dare and New pact (26 Dec 2026): the big
 * writing box and the rules under it as pills. `ink` is the dare's black card, `paper` the
 * pact's white one.
 */

export type CardTone = 'ink' | 'paper'

const SIZE = (n: number) => (n > 84 ? 'text-[21px]' : n > 56 ? 'text-[25px]' : n > 36 ? 'text-[29px]' : 'text-[34px]')

/** The writing box: big letters that step down as the text grows, taking the free space on the card. */
export function WriteBox({ tone, value, onChange, max, placeholder, label, typing, boxRef }: { tone: CardTone; value: string; onChange: (value: string) => void; max: number; placeholder: string; label: string; /** The keyboard is up (the box is measured again when the card changes around it). */ typing: boolean; boxRef?: React.RefObject<HTMLTextAreaElement | null> }) {
  const own = useRef<HTMLTextAreaElement>(null)
  const box = boxRef ?? own

  // It grows past the free space rather than scroll inside.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.minHeight = ''
    el.style.flex = 'none'
    el.style.height = '0px'
    const needed = el.scrollHeight
    el.style.height = ''
    el.style.flex = ''
    el.style.minHeight = `${needed}px`
  }, [value, typing, box])

  return (
    <textarea
      ref={box}
      rows={1}
      maxLength={max}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        // Done typing: the keyboard goes away and the rules come back.
        if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      enterKeyHint="done"
      placeholder={placeholder}
      aria-label={label}
      className={`mt-2 w-full grow resize-none overflow-hidden border-0 bg-transparent p-0 font-bold leading-[1.08] tracking-[-0.015em] outline-none !transition-none focus-visible:outline-none ${tone === 'ink' ? 'text-white caret-[var(--dare)] placeholder:text-[#8F8E97]' : 'text-[var(--ink)] caret-[var(--navy)] placeholder:text-[#7F8087]'} ${SIZE(value.length)}`}
    />
  )
}

export function pillClass(tone: CardTone, on: boolean): string {
  const base = 'h-11 min-w-0 whitespace-nowrap rounded-full text-[13px] font-bold active:scale-[0.97] max-[359px]:text-[12.5px]'
  if (tone === 'ink') return `${base} ${on ? 'bg-[var(--dare)] text-[var(--ink)]' : 'bg-[#3B5189] text-white'}`
  return `${base} ${on ? 'bg-[var(--navy)] text-white' : 'bg-[#E9EEF8] text-[var(--ink)]'}`
}

/** One rule on the card: its name, and the choices as pills, one picked. */
export function RuleRow<T extends string | number>({ tone, name, label, value, options, onChange, extra, fit = false }: { tone: CardTone; name: string; /** What it's called for screen readers, when the name is short ("Every"). */ label?: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange: (value: T) => void; /** After the choices: "another length", "pick a date". */ extra?: React.ReactNode; /** Choices of uneven length ("Today", "Tomorrow") take the width they need. */ fit?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`${tone === 'ink' ? 'w-[88px]' : 'w-[52px]'} shrink-0 text-[13.5px] font-bold`}>{name}</span>
      <div role="radiogroup" aria-label={label ?? name} className="flex min-w-0 flex-1 gap-1.5">
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} aria-label={o.hint} onClick={() => onChange(o.value)} className={`${fit ? 'flex-auto px-1' : 'flex-1'} ${pillClass(tone, o.value === value)}`}>
            {o.label}
          </button>
        ))}
        {extra}
      </div>
    </div>
  )
}

/** The dashed line between the words and the rules, like the edge of a ticket. */
export function TearLine({ tone }: { tone: CardTone }) {
  return <div aria-hidden="true" className="mb-3 mt-4 h-px shrink-0" style={{ background: `repeating-linear-gradient(90deg, ${tone === 'ink' ? '#5A5962' : '#9CA2AD'} 0 6px, transparent 6px 12px)` }} />
}
