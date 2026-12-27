'use client'

import React, { useEffect, useRef, useState } from 'react'
import { MARK_RED } from '@/lib/circleMark'

const INK = '#20232B'
const NAVY = '#243B70'
const HOUR = 3_600_000
/** Where the ring sits, in the 100-wide drawing. */
const RING = 46

export type WatchState = 'running' | 'done' | 'missed'

/**
 * The CirclePact watch, classic (owner, 26 Dec 2026): a white face with one thin ring that fills with
 * navy, clockwise from 12, as the time runs out.
 *
 * - Under 3 hours left the ring is our red; in the last hour it breathes.
 * - A thin hand ticks every second so the screen never looks frozen.
 * - Done round a face: the ring closes with a small tick at its edge. With no face: a check.
 * - Missed: grey and dotted.
 * - Reduce Motion stops the ticking and the breathing.
 *
 * `elapsed` is the share of the window gone (0 to 1). `endsAt` (ms) lets the
 * watch redraw itself every 30s and pick the red stage. Children sit
 * in the middle (a face on pact cards); with no children a small pin does.
 */
export default function CircleWatch({
  size = 48,
  elapsed,
  endsAt,
  state = 'running',
  children,
  className = '',
  title,
}: {
  size?: number
  elapsed?: number | null
  endsAt?: number | null
  state?: WatchState
  children?: React.ReactNode
  className?: string
  title?: string
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (state !== 'running') return
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [state])

  // The hand shows the real second, so watches side by side tick together.
  const hand = useRef<SVGGElement>(null)
  useEffect(() => {
    if (hand.current) hand.current.style.animationDelay = `-${Date.now() % 60_000}ms`
  }, [state])

  const left = endsAt != null ? endsAt - now : null
  const short = state === 'running' && left != null && left > 0 && left < 3 * HOUR
  const lastHour = short && left! < HOUR
  const share = Math.min(1, Math.max(0, elapsed ?? 0))
  // With a face in the middle the face is big and the ring runs close round it.
  const hasFace = children != null
  const capR = 38
  const wide = hasFace ? 5 : 3.5
  const capPx = (capR * 2 * size) / 100

  return (
    <span
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <svg width={size} height={size} viewBox="0 0 100 100" className="absolute inset-0 overflow-visible">
        <circle cx="50" cy="50" r="48" fill={state === 'missed' ? '#E3E6EB' : '#FFFFFF'} />
        {/* The way round: a thin grey track that fills with navy, and with our red once time is short. */}
        <circle cx="50" cy="50" r={RING} fill="none" stroke={state === 'missed' ? '#8A909C' : '#DDE0E6'} strokeWidth={wide} strokeDasharray={state === 'missed' ? '3 5' : undefined} />
        {(state === 'done' || (state === 'running' && share > 0)) && (
          <circle
            cx="50"
            cy="50"
            r={RING}
            fill="none"
            stroke={short ? MARK_RED : NAVY}
            strokeWidth={wide}
            strokeLinecap="round"
            strokeDasharray={`${(state === 'done' ? 1 : share) * 2 * Math.PI * RING} 400`}
            transform="rotate(-90 50 50)"
            className={lastHour ? 'cp-watch-breathe' : ''}
          />
        )}
        {state === 'running' && !hasFace && (
          <>
            <path d="M50 50 L66 60" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
            <g ref={hand} className="cp-watch-sec">
              <line x1="50" y1="56" x2="50" y2="20" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <circle cx="50" cy="50" r="3.4" fill={INK} />
          </>
        )}
        {state === 'done' && !hasFace && (
          <path d="M33 51 l11 11 23-24" fill="none" stroke={NAVY} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
      {hasFace && (
        <span
          className="absolute flex items-center justify-center overflow-hidden rounded-full"
          style={{
            width: capPx,
            height: capPx,
            left: (size - capPx) / 2,
            top: (size - capPx) / 2,
            boxShadow: `0 0 0 ${Math.max(1.5, size * 0.03)}px #fff`,
          }}
        >
          {children}
        </span>
      )}
      {hasFace && state === 'done' && (
        <span className="absolute flex items-center justify-center rounded-full" style={{ width: size * 0.4, height: size * 0.4, right: size * -0.05, bottom: size * -0.05, background: NAVY, boxShadow: '0 0 0 0.75px #fff' }}>
          <svg viewBox="0 0 24 24" width={size * 0.26} height={size * 0.26} aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </span>
  )
}
