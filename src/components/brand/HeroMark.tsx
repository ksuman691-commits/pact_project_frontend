'use client'

import { useEffect, useRef, useState } from 'react'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { MARK_RED, MARK_START, MARK_SWEEP, piePath } from '@/lib/circleMark'
import { MARK_EASE, MARK_MOTION } from '@/lib/markMotion'
import { tween } from '@/lib/tween'
import { PULL_EVENT } from '@/components/PullToRefresh'

interface HeroMarkProps {
  size: number
  color?: string
  /** Edge drawn round the mark at a constant 2px, whatever its size. */
  stroke?: string
  /** Faint rings round the mark, also 2px. */
  ringColor?: string
  /** The page is loading: once drawn, the mark ticks round until it's done, then pops. */
  busy?: boolean
  /** Called at the moment of the pop, for the sparks around it. */
  onPop?: () => void
  className?: string
  style?: React.CSSProperties
}

/**
 * The mark on the top of Dares, Pacts and Circles, and sunk into coloured page tops.
 *
 *   opening the page  it sweeps into shape
 *   still loading     the gap ticks round, like every other loading mark
 *   data in           it closes with a pop and a ring, then opens again
 *   pulling down      the missing slice closes with your finger
 *
 * One thing at a time, in that order, whatever the network does: a page that loads before the
 * drawing ends just draws. Reduced motion: it sits still.
 */
export default function HeroMark({ size, color = MARK_RED, stroke, ringColor, busy = false, onPop, className, style }: HeroMarkProps) {
  const reduce = useReduceMotion()
  const [sweep, setSweep] = useState(reduce ? MARK_SWEEP : 0)
  const [rot, setRot] = useState(0)
  const [scale, setScale] = useState(1)
  const [burst, setBurst] = useState(0)

  const busyRef = useRef(busy)
  const wake = useRef<() => void>(() => {})
  const popRef = useRef(onPop)
  useEffect(() => {
    popRef.current = onPop
  })
  useEffect(() => {
    busyRef.current = busy
    wake.current()
  }, [busy])

  useEffect(() => {
    if (reduce) {
      setSweep(MARK_SWEEP)
      setRot(0)
      setScale(1)
      return
    }
    let gone = false
    let idle = false
    let refreshing = false
    let pulled = 0
    const running = new Set<{ stop: () => void }>()
    const timers = new Set<number>()
    const move = (from: number, to: number, duration: number, onUpdate: (value: number) => void, ease: Parameters<typeof tween>[2]['ease'] = MARK_EASE.out) =>
      new Promise<void>((resolve) => {
        const control = tween(from, to, { duration, ease, onUpdate, onComplete: () => { running.delete(control); resolve() } })
        running.add(control)
      })
    const wait = (seconds: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => { timers.delete(id); resolve() }, seconds * 1000)
        timers.add(id)
      })
    const working = () => busyRef.current || refreshing
    const bump = (by: number) => (t: number) => setScale(1 + by * Math.sin(Math.PI * t))

    const load = async () => {
      let angle = 0
      do {
        const from = angle
        angle += 45
        await move(from, angle, MARK_MOTION.step, setRot, MARK_EASE.tick)
        await wait(MARK_MOTION.rest)
      } while (!gone && working())
      if (gone) return
      // Round to upright, so the slice ends where the logo has it.
      const left = (360 - (angle % 360)) % 360
      if (left) await move(angle, angle + left, 0.15 + left / 1200, setRot)
      setRot(0)
      await move(MARK_SWEEP, 360, MARK_MOTION.close, setSweep, MARK_EASE.inOut)
      popRef.current?.()
      void move(0, 1, 0.55, setBurst).then(() => setBurst(0))
      await move(0, 1, MARK_MOTION.pop, bump(0.14), 'linear')
      await wait(MARK_MOTION.hold)
      await move(360, MARK_SWEEP, MARK_MOTION.open, setSweep, MARK_EASE.inOut)
    }

    void (async () => {
      setScale(1)
      setRot(0)
      await move(0, MARK_SWEEP, MARK_MOTION.draw, setSweep)
      await move(0, 1, MARK_MOTION.settle, bump(0.06), 'linear')
      while (!gone) {
        if (working()) {
          if (pulled) {
            // Let go of a pull: the slice opens again, then it ticks.
            void move(1 + 0.06 * pulled, 1, 0.2, setScale)
            await move(MARK_SWEEP + 45 * pulled, MARK_SWEEP, 0.2, setSweep)
            pulled = 0
          }
          await load()
        } else {
          idle = true
          await new Promise<void>((resolve) => { wake.current = resolve })
          idle = false
        }
      }
    })()

    const onPull = (event: Event) => {
      const { progress, refreshing: now } = (event as CustomEvent<{ progress: number; refreshing: boolean }>).detail || { progress: 0, refreshing: false }
      refreshing = now
      if (now) wake.current()
      else if (idle && (progress > 0 || pulled > 0)) {
        const before = pulled
        pulled = Math.min(1, progress)
        if (progress > 0) {
          setSweep(MARK_SWEEP + 45 * pulled)
          setScale(1 + 0.06 * pulled)
        } else {
          // Let go too early: open back up.
          void move(MARK_SWEEP + 45 * before, MARK_SWEEP, 0.3, setSweep)
          void move(1 + 0.06 * before, 1, 0.3, setScale)
        }
      }
    }
    window.addEventListener(PULL_EVENT, onPull)
    return () => {
      gone = true
      wake.current = () => {}
      running.forEach((control) => control.stop())
      timers.forEach((id) => window.clearTimeout(id))
      window.removeEventListener(PULL_EVENT, onPull)
    }
  }, [reduce])

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`overflow-visible ${className ?? ''}`} style={style}>
      {/* Orbit rings: always there, thin and crisp; they ripple out on the pop. */}
      {ringColor && (
        <>
          <circle cx="50" cy="50" r={62 + 10 * burst} fill="none" stroke={ringColor} strokeWidth={2} vectorEffect="non-scaling-stroke" opacity={burst ? 1 - burst * 0.6 : 1} />
          <circle cx="50" cy="50" r={76 + 16 * burst} fill="none" stroke={ringColor} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="2 7" opacity={burst ? 1 - burst * 0.6 : 0.8} />
        </>
      )}
      {burst > 0 && burst < 1 && (
        <circle cx="50" cy="50" r={50 + 40 * burst} fill="none" stroke={stroke ?? color} strokeWidth={2} vectorEffect="non-scaling-stroke" opacity={1 - burst} />
      )}
      <g transform={`rotate(${rot} 50 50) translate(50 50) scale(${scale}) translate(-50 -50)`}>
        <path
          d={piePath(50, 50, 50, sweep, MARK_START)}
          fill={color}
          stroke={stroke}
          strokeWidth={stroke ? 2 : undefined}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  )
}
