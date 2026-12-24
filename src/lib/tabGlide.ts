import { useSyncExternalStore } from 'react'

/** The four tabs, left to right: the order of the bottom bar and of swiping. */
export const TAB_HREFS = ['/feed', '/circles', '/pacts', '/dares'] as const
export type TabHref = (typeof TAB_HREFS)[number]

// The tab a swipe is landing on, until the address catches up. The bottom bar lights it up the
// moment the finger lifts instead of waiting for the glide and the route change.
let target: TabHref | null = null
const listeners = new Set<() => void>()

export function setGlideTarget(next: TabHref | null): void {
  if (next === target) return
  target = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useGlideTarget(): TabHref | null {
  return useSyncExternalStore(subscribe, () => target, () => null)
}
