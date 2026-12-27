import type { Dare } from '@/types'

/** Posted when there's a full-screen dare moment to show. DareOnHost (in the layout) shows them one by one. */
export const DARE_ON_EVENT = 'cp:dare-on'

export type DareOnSide = 'creator' | 'doer'

/** Someone said yes ("Suman's in!"), or a cheer: `count` is which one it was, 1 or 2. */
export type DareMoment = { kind: 'on'; dare: Dare; side: DareOnSide } | { kind: 'cheer'; dares: Dare[]; side: DareOnSide; count: number }

function announce(moment: DareMoment): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<DareMoment>(DARE_ON_EVENT, { detail: moment }))
}

export function announceDareOn(data: { dare: Dare; side: DareOnSide }): void {
  announce({ kind: 'on', ...data })
}

/** The confetti page: for the sender as a cheer goes out, and for the doer the first time they see it. */
export function announceCheer(data: { dares: Dare[]; side: DareOnSide; count: number }): void {
  announce({ kind: 'cheer', ...data })
}

const seenKey = (userId: number, dareId: number) => `cp:dare-on:${userId}:${dareId}`
const cheerKey = (userId: number, dareId: number) => `cp:dare-cheer:${userId}:${dareId}`

/** The sender sees "they're in" once per dare on this device. True the first time only. */
export function firstLookAtYes(userId: number, dareId: number): boolean {
  try {
    if (window.localStorage.getItem(seenKey(userId, dareId)) != null) return false
    window.localStorage.setItem(seenKey(userId, dareId), String(Date.now()))
    return true
  } catch {
    // Storage blocked: we couldn't remember it, so it would come back on every visit.
    return false
  }
}

/** The doer sees each cheer once on this device. True when there's one they haven't seen. */
export function firstLookAtCheer(userId: number, dareId: number, count: number): boolean {
  try {
    if (Number(window.localStorage.getItem(cheerKey(userId, dareId)) ?? 0) >= count) return false
    window.localStorage.setItem(cheerKey(userId, dareId), String(count))
    return true
  } catch {
    return false
  }
}
