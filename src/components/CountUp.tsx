'use client'

import { useEffect, useRef, useState } from 'react'
import { animate } from 'framer-motion'
import { useReduceMotion } from '@/hooks/useReduceMotion'

/** Counts up to the value the first time it's ready, and between values after that. */
export function CountUp({ value, ready = true, delay = 0 }: { value: number; ready?: boolean; delay?: number }) {
  const reduce = useReduceMotion()
  const [shown, setShown] = useState(reduce ? value : 0)
  const from = useRef(reduce ? value : 0)
  useEffect(() => {
    if (!ready) return
    if (reduce) {
      setShown(value)
      return
    }
    const c = animate(from.current, value, {
      duration: Math.min(1.1, 0.45 + Math.abs(value - from.current) * 0.04),
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(v),
      onComplete: () => {
        from.current = value
      },
    })
    return () => c.stop()
  }, [value, ready, reduce, delay])
  return <>{Math.round(shown)}</>
}
