import type { Dare } from '@/types'

/** Posted when a dare is on: someone said yes. DareOnHost (in the layout) shows it. */
export const DARE_ON_EVENT = 'cp:dare-on'

export type DareOnSide = 'creator' | 'doer'

export interface DareOnData {
  dare: Dare
  side: DareOnSide
}

export function announceDareOn(data: DareOnData): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<DareOnData>(DARE_ON_EVENT, { detail: data }))
}

const seenKey = (userId: number, dareId: number) => `cp:dare-on:${userId}:${dareId}`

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
