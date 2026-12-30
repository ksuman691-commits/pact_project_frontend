import confetti from 'canvas-confetti'
import { prefersReducedMotion } from '@/lib/motion'
import type { Per } from '@/lib/finishRule'

/** Brand colours, so the confetti looks like CirclePact and not a party shop. */
const COLORS = ['#243B70', '#20232B', '#9CA2AD', '#CDD1D8', '#2E7D5B']
const LIGHT_COLORS = ['#FFFFFF', '#CDD1D8', '#9CA2AD', '#FFFFFF']
/** For the yellow dare screens. */
const DARE_COLORS = ['#20232B', '#FFFFFF', '#E5363B']

export type ConfettiSize = 'small' | 'medium' | 'big'

/** Confetti that stays off for people who asked for less motion. */
export function fireConfetti(size: ConfettiSize = 'medium', opts: { light?: boolean; dare?: boolean; x?: number; y?: number } = {}): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return
  const count = size === 'small' ? 50 : size === 'medium' ? 80 : 130
  confetti({
    particleCount: count,
    spread: size === 'big' ? 90 : 70,
    origin: { x: opts.x ?? 0.5, y: opts.y ?? 0.55 },
    colors: opts.dare ? DARE_COLORS : opts.light ? LIGHT_COLORS : COLORS,
    disableForReducedMotion: true,
    zIndex: 120,
  })
}

/** canvas-confetti draws on one shared canvas on document.body; call this when leaving a screen. */
export function stopConfetti(): void {
  try {
    confetti.reset()
  } catch {
    // Nothing was drawn.
  }
}

/** A real threshold the server says was reached. */
export interface MilestoneData {
  type: 'streak' | 'halfway' | 'final_day' | 'comeback' | string
  value: number
  /** comeback: posted again within 48 hours, so the miss costs half */
  within_48h?: boolean | null
}

/** Numbers from GET /api/pacts/{id}/celebration for the check-in moment. */
export interface CheckInExtras {
  streak?: { before: number; after: number } | null
  circle?: { name?: string | null; before: number; after: number; total: number } | null
  milestone?: MilestoneData | null
}

export interface CheckInCelebrationData extends CheckInExtras {
  kind: 'check-in'
  /** A weekly or monthly pact: say the week or month, not the day. */
  per?: Per
  pactId: number
  title?: string | null
  day?: number | null
  totalDays?: number | null
}

export interface MilestoneCelebrationData {
  kind: 'milestone'
  pactId: number
  title?: string | null
  day?: number | null
  totalDays?: number | null
  milestone: MilestoneData
}

export type CelebrationItem = CheckInCelebrationData | MilestoneCelebrationData
