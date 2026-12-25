type Ease = 'linear' | readonly [number, number, number, number]

/** The y of a CSS cubic-bezier at x, by bisection (plenty for a logo). */
function bezier([x1, y1, x2, y2]: readonly [number, number, number, number], x: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let low = 0
  let high = 1
  for (let i = 0; i < 18; i += 1) {
    const mid = (low + high) / 2
    if (at(x1, x2, mid) < x) low = mid
    else high = mid
  }
  return at(y1, y2, (low + high) / 2)
}

/**
 * Counts from one number to another. The logo needs nothing more, and it is on every page:
 * drawing it with framer-motion made every visitor download that library first.
 */
export function tween(from: number, to: number, { duration, ease = 'linear', onUpdate, onComplete }: { duration: number; ease?: Ease; onUpdate: (value: number) => void; onComplete?: () => void }) {
  let frame = 0
  let start: number | null = null
  const step = (now: number) => {
    start ??= now
    const x = Math.min(1, (now - start) / (duration * 1000))
    onUpdate(x === 1 ? to : from + (to - from) * (ease === 'linear' ? x : bezier(ease, x)))
    if (x < 1) frame = requestAnimationFrame(step)
    else onComplete?.()
  }
  frame = requestAnimationFrame(step)
  return { stop: () => cancelAnimationFrame(frame) }
}
