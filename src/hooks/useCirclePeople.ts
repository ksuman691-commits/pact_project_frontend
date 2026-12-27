'use client'

import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useCircles } from '@/hooks/useCircles'
import { circleJoinRequestService } from '@/services/api'
import { useAuthStore } from '@/store/auth'

export interface CirclePerson {
  id: number
  name: string
  username: string
  avatarUrl: string | null
  onFire?: boolean | null
  /** The first of your circles they're in. */
  circle: string
}

/** People you share a circle with, once each. A few small circles are enough for a suggestion; big ones only list people you follow. */
export function useCirclePeople(enabled = true, exceptCircleId?: number): CirclePerson[] {
  const { user } = useAuthStore()
  const circles = useCircles(enabled)
  const small = ((enabled ? circles.data : null) || [] as any[]).filter((c: any) => !c.is_big && Number(c.id) !== exceptCircleId).slice(0, 4)
  const lists = useQueries({
    queries: small.map((c: any) => ({
      queryKey: ['circle-members', Number(c.id)],
      queryFn: async () => (await circleJoinRequestService.listMembers(Number(c.id))).data as any[],
      staleTime: 5 * 60_000,
    })),
  })
  const stamp = lists.map((l) => l.dataUpdatedAt).join(',')
  return useMemo(() => {
    const people = new Map<number, CirclePerson>()
    lists.forEach((list, i) => {
      for (const m of Array.isArray(list.data) ? (list.data as any[]) : []) {
        const id = Number(m.user_id)
        if (!id || id === Number(user?.id) || people.has(id)) continue
        people.set(id, { id, name: m.full_name || m.username, username: m.username, avatarUrl: m.avatar_url ?? null, onFire: Boolean(m.on_fire), circle: String(small[i]?.name || '') })
      }
    })
    return [...people.values()]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp, user?.id])
}
