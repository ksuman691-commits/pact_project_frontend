/**
 * How the CirclePact mark moves, everywhere it appears (owner, 27 Dec 2026: "the animation should be
 * consistent"). CircleMark, HeroMark and the loading spinner all take their timings from here.
 *
 *   draw   it sweeps into shape and settles: a page or an empty state opening
 *   tick   the gap steps round like a clock hand: something is loading
 *   close  the missing slice fills with a pop: done
 *   open   the slice opens again, back to the logo
 *
 * Seconds. The spinner's ticks are CSS (.cp-mark-tick in globals.css): eight steps in 3.4s, each
 * moving for 72% of its turn, which is step + rest here. Change both together.
 */
export const MARK_MOTION = { draw: 0.62, settle: 0.22, close: 0.28, pop: 0.3, hold: 0.45, open: 0.42, step: 0.306, rest: 0.119 } as const

type Bezier = readonly [number, number, number, number]
export const MARK_EASE: { out: Bezier; inOut: Bezier; tick: Bezier } = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
  tick: [0.34, 1.56, 0.64, 1],
}
