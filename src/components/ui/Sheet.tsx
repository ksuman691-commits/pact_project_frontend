'use client'

import { lockScroll } from '@/lib/scrollLock'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { motion, useDragControls } from 'framer-motion'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import BodyPortal from '@/components/BodyPortal'
import { OverlayClose } from '@/components/ProfileLink'
import { useBackToClose } from '@/hooks/useBackToClose'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'

/*
 * The one bottom sheet (22 Dec 2026, https://claude.ai/artifact/SJtpTF16eBApZa9gLeUu3E).
 * Every menu, question, picker and small form opens in it, so they share one corner, one dim,
 * one handle and one way to close: tap outside, swipe the top down, Back or Escape.
 *
 * Build sheets from SheetTitle, SheetGroup + the rows in SettingsGroup, SheetTiles and
 * SheetButton. Don't make another `fixed inset-0` panel.
 */

// Open sheets, oldest first: Escape and Tab belong to the top one only.
const stack: symbol[] = []

interface SheetProps {
  open: boolean
  onClose: () => void
  /** What the sheet is, for screen readers. */
  label: string
  children: ReactNode
  /** Stays at the bottom while the rest scrolls (the main button of a long sheet). */
  footer?: ReactNode
  /** While something is being saved: the sheet can't be dismissed. */
  locked?: boolean
  /** For writing: as tall as the space above the keyboard, however little is in it. */
  tall?: boolean
  /** "top" goes over full-screen viewers, and over another sheet. */
  layer?: 'normal' | 'top'
}

export default function Sheet({ open, ...props }: SheetProps) {
  const close = () => {
    if (!props.locked) props.onClose()
  }
  useBackToClose(open, close)
  if (!open) return null
  return (
    <BodyPortal>
      <OverlayClose.Provider value={close}>
        <Panel {...props} onClose={close} />
      </OverlayClose.Provider>
    </BodyPortal>
  )
}

function Panel({ onClose, label, children, footer, tall = false, layer = 'normal' }: Omit<SheetProps, 'open' | 'locked'>) {
  const still = useReduceMotion()
  const drag = useDragControls()
  const panel = useRef<HTMLDivElement>(null)
  const { inset, height } = useKeyboardInset()
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    const me = Symbol('sheet')
    stack.push(me)
    const root = document.documentElement
    root.dataset.sheet = 'open' // Toasts move to the top while a sheet's buttons are at the bottom.
    const before = document.activeElement as HTMLElement | null
    const unlock = lockScroll()
    const el = panel.current
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })

    const onKey = (event: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return
      if (event.key === 'Escape') {
        event.stopPropagation()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab' || !el) return
      const stops = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select, [tabindex="0"]')].filter((x) => x.offsetParent !== null)
      if (stops.length === 0) return
      const first = stops[0]
      const last = stops[stops.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(me), 1)
      if (stack.length === 0) delete root.dataset.sheet
      unlock()
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  return (
    <div
      className={`fixed inset-0 flex items-end justify-center ${layer === 'top' ? 'z-[140]' : 'z-[90]'}`}
      // A sheet over a photo or story: its taps must not reach the viewer's own gestures.
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <motion.button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default"
        style={{ background: 'rgba(15,16,20,0.55)', transitionProperty: 'none' }}
        initial={still ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="relative flex w-full max-w-md flex-col rounded-t-[28px] bg-[var(--card)] text-[var(--ink)] !outline-none"
        style={{ marginBottom: inset, maxHeight: height ? height - 12 : '88dvh', ...(tall ? { height: height ? height - 12 : 'min(88dvh, 540px)' } : null), transitionProperty: 'none' }}
        initial={still ? false : { y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.9 }}
        dragSnapToOrigin
        onDragEnd={(_e, info) => {
          if (info.offset.y > 90 || info.velocity.y > 550) onClose()
        }}
      >
        <div className="flex h-7 shrink-0 cursor-grab touch-none items-start justify-center pt-2.5" onPointerDown={(e) => drag.start(e)} aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-[#E3E6EB]" />
        </div>
        <div
          className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-4"
          style={{ paddingBottom: footer ? 14 : inset ? 16 : 'max(1.5rem, calc(env(safe-area-inset-bottom) + 0.75rem))' }}
        >
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-[var(--hairline)] px-4 pt-3" style={{ paddingBottom: inset ? 12 : 'max(1rem, calc(env(safe-area-inset-bottom) + 0.5rem))' }}>
            {footer}
          </div>
        )}
      </motion.div>
    </div>
  )
}

export function SheetTitle({ children, sub, right }: { children: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-1">
      <div className="min-w-0">
        <h2 className="break-words text-[17px] font-extrabold leading-[1.2] tracking-[-0.0125em] text-[var(--ink)]">{children}</h2>
        {sub && <p className="mt-1 text-[13px] leading-[1.4] text-[var(--muted)]">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

/** A white card of rows, split by hairlines. */
export function SheetGroup({ title, note, children, role, label }: { title?: string; note?: ReactNode; children: ReactNode; role?: string; label?: string }) {
  return (
    <div>
      {title && <h3 className="mb-2 px-1 text-[13.5px] font-extrabold tracking-[-0.005em]">{title}</h3>}
      <div role={role} aria-label={label} className="divide-y divide-[#ECEEF2] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white">{children}</div>
      {note && <p className="mt-2 px-1 text-[12.5px] leading-snug text-[var(--muted)]">{note}</p>}
    </div>
  )
}

const BUTTON = {
  primary: { background: 'var(--navy)', color: '#FFFFFF' },
  danger: { background: '#B42318', color: '#FFFFFF' },
  quiet: { background: '#ECEEF2', color: 'var(--ink)' },
  dare: { background: 'var(--navy)', color: 'var(--dare)' },
} as const

/** The full-width button of a sheet. One height, four looks. */
export function SheetButton({ tone = 'primary', className = '', ...rest }: { tone?: keyof typeof BUTTON } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={`flex h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[14.5px] font-bold transition active:scale-[0.98] disabled:opacity-45 ${className}`}
      style={BUTTON[tone]}
    />
  )
}

export interface SheetTile {
  icon: ReactNode
  label: string
  onClick?: () => void
  href?: string
  solid?: boolean
  disabled?: boolean
}

/** Up to three equal actions side by side, icon over label. */
export function SheetTiles({ tiles, tall = false }: { tiles: SheetTile[]; tall?: boolean }) {
  return (
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}>
      {tiles.map((tile) => (
        <button
          key={tile.label}
          type="button"
          onClick={tile.onClick}
          disabled={tile.disabled}
          className={`flex flex-col items-center justify-center gap-[7px] rounded-[20px] border text-[13px] font-bold transition active:scale-[0.97] disabled:opacity-50 [&>svg]:size-6 ${tall ? 'h-[88px]' : 'h-[76px]'}`}
          style={tile.solid ? { background: 'var(--navy)', borderColor: 'var(--navy)', color: '#FFFFFF' } : { background: '#FFFFFF', borderColor: 'var(--hairline)', color: 'var(--ink)' }}
        >
          {tile.icon}
          {tile.label}
        </button>
      ))}
    </div>
  )
}

/** The pact, as a light blue ticket. */
export function PactTicket({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="rounded-[22px] bg-[var(--pacts-bg)] px-[18px] pb-[18px] pt-4 text-[var(--ink)]">
      {(left || right) && (
        <div className="mb-1.5 flex min-h-6 items-center justify-between gap-3 text-[12.5px] font-semibold">
          <span>{left}</span>
          {right && <span className="shrink-0 rounded-full bg-[var(--dare)] px-2.5 py-[3px] font-bold tabular-nums text-[var(--ink)]">{right}</span>}
        </div>
      )}
      <p className="line-clamp-3 break-words text-[21px] font-extrabold leading-[1.1] tracking-[-0.015em]">{title}</p>
    </div>
  )
}

/** Pick one of a few, as rows with a round mark on the right. */
export function SheetChoices<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: readonly { id: T; label: string; hint?: string }[]; onChange: (id: T) => void }) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="divide-y divide-[#ECEEF2] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white">
      {options.map((option) => (
        <label key={option.id} className="flex min-h-[60px] cursor-pointer items-center gap-3 px-4 py-2.5 has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--navy)]">
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold leading-snug">{option.label}</span>
            {option.hint && <span className="block text-[12.5px] leading-snug text-[var(--muted)]">{option.hint}</span>}
          </span>
          <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} className="sr-only" />
          <span aria-hidden="true" className="size-[22px] shrink-0 rounded-full bg-white" style={{ border: value === option.id ? '7px solid var(--navy)' : '0.5px solid #8A8C93' }} />
        </label>
      ))}
    </div>
  )
}

/** The text boxes inside sheets. */
export const sheetInput = 'w-full rounded-[16px] border border-[var(--hairline)] bg-white px-4 text-[16px] text-[var(--ink)] !outline-none placeholder:text-[#7A7C83] focus:border-[var(--navy)] focus:shadow-[inset_0_0_0_0.75px_var(--navy)] disabled:opacity-60'
export const sheetLabel = 'mb-1.5 block px-1 text-[12.5px] font-bold text-[var(--muted)]'
