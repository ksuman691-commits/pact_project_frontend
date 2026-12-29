'use client'

import { useSyncExternalStore } from 'react'

/**
 * The welcome on Home, for someone who has just signed up (owner, 29 Dec 2026: people look around
 * before they're asked for a pact). Set when the age step is done, gone for good once they choose.
 * Kept per account, so a second person on the same phone gets their own.
 */
const KEY = 'cp:welcome'
let waitingFor: string | null | undefined
const listeners = new Set<() => void>()

function read(): string | null {
  if (waitingFor !== undefined) return waitingFor
  try {
    waitingFor = window.localStorage.getItem(KEY)
  } catch {
    waitingFor = null
  }
  return waitingFor
}

function write(value: string | null) {
  waitingFor = value
  try {
    if (value) window.localStorage.setItem(KEY, value)
    else window.localStorage.removeItem(KEY)
  } catch {
    // Storage blocked: it lasts until the app is closed.
  }
  listeners.forEach((listener) => listener())
}

export const welcomeNewPerson = (userId: number) => write(String(userId))
export const welcomeDone = () => write(null)

export function useWelcome(userId: number | null | undefined): boolean {
  const waiting = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    () => null,
  )
  return userId != null && waiting === String(userId)
}
