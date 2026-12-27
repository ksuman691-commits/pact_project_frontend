import type { Dare } from '@/types'
import { activeDeadline, dareState } from '@/lib/dareView'

/**
 * Daring a circle sends each member their own dare (POST /api/dares/circle), so accepting, proof
 * and rewards work one to one. To the person who sent it, it's still one dare to the circle: these
 * put the copies back together.
 */

/** The circle a dare was sent to, for the two people in it. Null for a dare to one person or to everyone. */
export function daredCircle(dare: Dare): string | null {
  return dare.circle_id && dare.circle_name && !dare.is_open && !dare.is_official ? dare.circle_name : null
}

/** Copies sent together share all of this. The reward isn't here: "ask for more" can change one person's.
 *  Nor is complete_by: each person's clock starts when they say yes, so it differs from then on. */
const batchKey = (dare: Dare) => [dare.circle_id, dare.respond_by, dare.title].join('|')

export type DareItem = { key: string; dare: Dare; circle?: undefined } | { key: string; circle: string; dares: Dare[] }

/**
 * `list` with each circle dare you sent as one item, holding everyone's copy: `all` is every dare
 * you have, so people who already finished or passed still count.
 */
export function gatherCircleDares(list: Dare[], all: Dare[], userId?: number | null): DareItem[] {
  const seen = new Set<string>()
  const items: DareItem[] = []
  for (const dare of list) {
    // Once someone's proof is in or their reward is due, it's between you and them: that copy stands alone.
    const open = ['awaiting_response', 'in_progress'].includes(dareState(dare))
    const circle = open && userId != null && dare.creator_id === userId ? daredCircle(dare) : null
    if (!circle) {
      items.push({ key: String(dare.id), dare })
      continue
    }
    const key = batchKey(dare)
    if (seen.has(key)) continue
    seen.add(key)
    items.push({ key: `circle-${key}`, circle, dares: all.filter((d) => d.creator_id === userId && batchKey(d) === key) })
  }
  return items
}

/** Where everyone in the circle stands. */
export function circleTally(dares: Dare[]) {
  const by = (...states: string[]) => dares.filter((d) => states.includes(dareState(d)))
  return {
    waiting: by('awaiting_response'),
    doing: by('in_progress'),
    proof: by('awaiting_review'),
    done: by('completed'),
    out: by('declined', 'expired', 'cancelled', 'not_completed'),
  }
}

/** The dare whose clock the card shows: an answer still to come first, then whoever is doing it. */
export function circleClock(dares: Dare[]): Dare {
  const { waiting, doing } = circleTally(dares)
  return waiting[0] ?? doing[0] ?? dares.find((d) => activeDeadline(d)) ?? dares[0]
}
