'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Camera, Images, Type } from 'lucide-react'

/** How someone chose to post: the camera, words, or a photo or video they already have. */
export type PostStart = { kind: 'camera' } | { kind: 'text' } | { kind: 'gallery'; file: File }

/** The button's own look while it widens, and what it sits on. */
type Tone = 'navy' | 'pale'

const OPEN_MS = 600
const CLOSE_MS = 280
/** A second tap of a double tap lands on whatever opened under the finger: ignore it. */
const SETTLE_MS = 420
/** Three words and three icons need this much room. */
const MIN_WIDTH = 244
/** Below this they are drawn a little smaller. */
const ROOMY = 280
const EASE = 'cubic-bezier(0.45, 0.05, 0.2, 1)'
const NAVY = '#243B70'
const PALE = '#E9EEF8'

interface Box {
  /** The row the choices fill, measured from the button. */
  left: number
  top: number
  width: number
  height: number
  /** Where the button is inside that row, so the bar starts exactly on it. */
  clip: string
  pill: { left: number; top: number; width: number; height: number }
}

/**
 * A "Post Day N" button that never opens the camera by itself. A tap widens it across its row
 * (the nearest `data-post-row`, whose value is the space to keep at both ends), then it parts into
 * Camera, Text and Gallery. The gallery opens straight from here, so there's no camera behind it.
 */
export default function PostChoices({ label, tone = 'navy', onPale = false, height: tall = 44, wrapClassName = '', className, pillClassName, children, onPick }: {
  /** What the button does, for screen readers: "Post Day 2". */
  label: string
  tone?: Tone
  /** The row is pale blue already, so the pale choices are white. */
  onPale?: boolean
  /** How tall the choices are at least: enough to cover what's in the row (a 46px face). */
  height?: number
  wrapClassName?: string
  className: string
  /** When the button's tap area is bigger than what's painted: the painted part. */
  pillClassName?: string
  children: React.ReactNode
  onPick: (start: PostStart) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const byKeyboard = useRef(false)
  const [box, setBox] = useState<Box | null>(null)
  const [open, setOpen] = useState(false)
  const [settled, setSettled] = useState(false)

  const show = (event: React.MouseEvent) => {
    const wrapEl = wrap.current
    const painted = (pill.current ?? trigger.current)?.getBoundingClientRect()
    if (!wrapEl || !painted || box) return
    byKeyboard.current = event.detail === 0
    const from = wrapEl.getBoundingClientRect()
    const rowEl = wrapEl.closest<HTMLElement>('[data-post-row]') ?? wrapEl
    const row = rowEl.getBoundingClientRect()
    const inset = Number(rowEl.dataset.postRow) || 0
    let left = row.left + inset
    const right = Math.max(row.right - inset, painted.right)
    // Never narrower than three readable choices, and never off the screen.
    left = Math.max(8, Math.min(left, painted.left, right - MIN_WIDTH))
    const height = Math.max(tall, painted.height)
    const top = painted.top + painted.height / 2 - height / 2
    const at = { left: painted.left - left, top: painted.top - top, width: painted.width, height: painted.height }
    setBox({
      left: left - from.left,
      top: top - from.top,
      width: right - left,
      height,
      clip: `inset(${at.top}px ${right - painted.right}px ${at.top}px ${at.left}px round 999px)`,
      pill: at,
    })
  }

  const hide = useCallback(() => setOpen(false), [])

  // Painted once exactly where the button is, then let go.
  useLayoutEffect(() => {
    if (!box) return
    bar.current?.getBoundingClientRect()
    setOpen(true)
  }, [box])

  useEffect(() => {
    if (!box) return
    if (!open) {
      setSettled(false)
      const timer = window.setTimeout(() => {
        if (bar.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true })
        setBox(null)
      }, CLOSE_MS)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(() => {
      setSettled(true)
      if (byKeyboard.current) bar.current?.querySelector('button')?.focus({ preventScroll: true })
    }, SETTLE_MS)
    const outside = (event: Event) => {
      if (wrap.current?.contains(event.target as Node)) return
      hide()
      // A tap outside only puts the choices away; it doesn't also open the photo under the finger.
      const swallow = (click: Event) => {
        click.preventDefault()
        click.stopPropagation()
      }
      document.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => document.removeEventListener('click', swallow, true), 600)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      hide()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', key, true)
    // The row's width changed under it (the phone was turned): start again from the button.
    window.addEventListener('resize', hide)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', hide)
    }
  }, [box, open, hide])

  const pick = (start: PostStart) => {
    hide()
    onPick(start)
  }

  const side = onPale ? '#FFFFFF' : PALE
  const choices = [
    { key: 'camera', text: 'Camera', icon: Camera, hint: 'Take a photo or video', solid: true, onClick: () => pick({ kind: 'camera' }) },
    { key: 'text', text: 'Text', icon: Type, hint: 'Post a text', solid: false, onClick: () => pick({ kind: 'text' }) },
    { key: 'gallery', text: 'Gallery', icon: Images, hint: 'Choose a photo or video from your gallery', solid: false, onClick: () => file.current?.click() },
  ]
  // Opening: widen, then part, with the choices arriving from the button's side. Closing: all at once.
  const ease = (what: string, ms: number, delay: number) => `${what} ${open ? ms : CLOSE_MS / 2}ms ease ${open ? delay : 0}ms`

  return (
    <div ref={wrap} className={`relative ${wrapClassName}`} onClick={(event) => event.stopPropagation()}>
      <button ref={trigger} type="button" onClick={show} aria-label={label} aria-expanded={open} className={className} style={box ? { opacity: 0 } : undefined}>
        {pillClassName ? <span ref={pill} className={pillClassName}>{children}</span> : children}
      </button>
      {box && (
        <div
          ref={bar}
          role="group"
          aria-label={label}
          className="cp-post-choices absolute z-20"
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
            clipPath: open ? 'inset(0px 0px 0px 0px round 999px)' : box.clip,
            transition: `clip-path ${open ? OPEN_MS : CLOSE_MS}ms ${EASE}`,
            pointerEvents: open && settled ? 'auto' : 'none',
          }}
        >
          {/* The row's own colour, so nothing of the row shows between the choices. */}
          <span aria-hidden="true" className="absolute inset-0" style={{ background: onPale ? 'var(--pacts-bg)' : 'var(--card)', opacity: open ? 1 : 0, transition: open ? ease('opacity', 0, 480) : `opacity 0ms linear ${CLOSE_MS / 2}ms` }} />
          {/* The button itself, growing. It leaves once the three choices are drawn on it. */}
          <span aria-hidden="true" className="absolute inset-0" style={{ background: tone === 'navy' ? NAVY : PALE, opacity: open ? 0 : 1, transition: ease('opacity', 200, 540) }} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-[2] flex items-center justify-center gap-[7px] whitespace-nowrap text-[13.5px] font-bold"
            style={{ ...box.pill, color: tone === 'navy' ? '#FFFFFF' : NAVY, opacity: open ? 0 : 1, transition: ease('opacity', 140, 0) }}
          >
            {children}
          </span>
          <div className={`absolute inset-0 flex ${box.width < ROOMY ? 'gap-1' : 'gap-1.5'}`}>
            {choices.map((choice, i) => {
              const late = 200 + (choices.length - 1 - i) * 80
              const plain = tone === 'navy' ? '#FFFFFF' : NAVY
              return (
                <button
                  key={choice.key}
                  type="button"
                  aria-label={choice.hint}
                  onClick={choice.onClick}
                  className="relative flex h-full min-w-0 flex-1 items-center justify-center gap-[7px] overflow-hidden whitespace-nowrap rounded-full text-[13.5px] font-bold active:brightness-95 focus-visible:-outline-offset-4"
                  style={{ backgroundColor: choice.solid ? NAVY : side, color: choice.solid ? '#FFFFFF' : NAVY, ...(open ? null : { backgroundColor: 'transparent', color: plain }), outlineColor: choice.solid ? '#FFFFFF' : undefined, transition: `${ease('background-color', 200, 420)}, ${ease('color', 200, 420)}` }}
                >
                  <span className={`flex items-center ${box.width < ROOMY ? 'gap-[5px] text-[13px]' : 'gap-[7px]'}`} style={{ opacity: open ? 1 : 0, transition: ease('opacity', 220, late) }}>
                    <choice.icon className={`${box.width < ROOMY ? 'size-[15px]' : 'size-[17px]'} shrink-0`} style={{ transition: 'none' }} strokeWidth={2.3} aria-hidden="true" />
                    {choice.text}
                  </span>
                </button>
              )
            })}
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const picked = event.target.files?.[0]
              event.target.value = ''
              if (picked) pick({ kind: 'gallery', file: picked })
            }}
          />
        </div>
      )}
    </div>
  )
}
