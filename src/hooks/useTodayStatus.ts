'use client'

import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'
import { useAuthStore } from '@/store/auth'
import { startsWhen } from '@/lib/startsWhen'
import { perOf } from '@/lib/pactWhen'

export interface TodayPact {
  id: number
  title: string
  circle_id: number | null
  circle_name: string | null
  end_date: string | null
  posted_today: boolean
  /** When your latest moment on it went up (UTC ISO). Null when not posted. */
  posted_at?: string | null
  start_date?: string | null
  /** Today's day number in the pact's own time zone. */
  day?: number | null
  total_days?: number | null
  /** You started it (not joined). */
  mine?: boolean
  /** Weekly: posted_today means this pact week, and day_ends_at is when the week closes. */
  weekly?: boolean
  /** The same for every pact: 'week' and 'month' are open until day_ends_at. Read it with perOf(). */
  period?: 'day' | 'week' | 'month'
  /** When today's check-in closes: midnight in the pact's time zone (UTC ISO). */
  day_ends_at?: string | null
  /** Who nudged you on this pact today: "Priya and 2 others nudged you". */
  nudged_by?: { count: number; line: string } | null
}

const storageKey = (userId: number | string) => `cp:today:${userId}`

function readCache(userId: number | string | undefined): TodayPact[] | undefined {
  if (userId == null || typeof window === 'undefined') return undefined
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as { day: string; pacts: TodayPact[] }
    // Yesterday's "posted" flags are wrong today, so only reuse today's copy.
    if (parsed.day !== new Date().toDateString()) return undefined
    return parsed.pacts
  } catch {
    return undefined
  }
}

/** Its start date is still to come (the server sends no day for it). */
export const isUpcoming = (pact: TodayPact) => pact.day == null && startsWhen(pact) != null

/**
 * Home's Today card in one request (GET /api/me/today). The last answer is
 * kept in localStorage so the card paints instantly on the next visit, then
 * refreshes in the background.
 */
export function useTodayStatus() {
  const { user } = useAuthStore()
  const query = useQuery({
    queryKey: ['me-today', user?.id],
    queryFn: async () => {
      const response = await api.get('/api/me/today', { timeout: 12000 })
      return (response.data?.pacts ?? []) as TodayPact[]
    },
    enabled: !!user?.id,
    staleTime: 60_000,
    initialData: () => readCache(user?.id),
    initialDataUpdatedAt: 0,
  })

  useEffect(() => {
    if (!query.data || user?.id == null) return
    try {
      window.localStorage.setItem(storageKey(user.id), JSON.stringify({ day: new Date().toDateString(), pacts: query.data }))
    } catch {
      // Storage can be full or blocked; the card still works without it.
    }
  }, [query.data, user?.id])

  // A pact that hasn't started has no check-in yet: it's kept apart, so nothing says it's waiting today.
  const { pacts, upcoming } = useMemo(() => {
    const all = query.data ?? []
    return { pacts: all.filter((pact) => !isUpcoming(pact)), upcoming: all.filter(isUpcoming) }
  }, [query.data])
  const pending = pacts.find((p) => !p.posted_today) ?? null
  return {
    pacts,
    /** Yours, but not started yet. */
    upcoming,
    pendingPact: pending,
    allDone: pacts.length > 0 && !pending,
    isLoading: query.data === undefined && query.isLoading,
  }
}
