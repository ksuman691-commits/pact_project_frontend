'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { circleService, followService, pactService } from '@/services/api'
import { queryKeys } from '@/lib/queryKeys'

type Kind = 'follow' | 'pact' | 'circle'

const said = (error: any, fallback: string) => (typeof error?.response?.data?.detail === 'string' ? error.response.data.detail : fallback)

/** Follow a person, join a pact or an open circle straight from a list. Remembers what was done while the list is open. */
export function useQuickJoin() {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())
  const key = (kind: Kind, id: number) => `${kind}:${id}`

  const run = async (kind: Kind, id: number, work: () => Promise<void>) => {
    if (busy) return
    setBusy(key(kind, id))
    try {
      await work()
      setDone((prev) => new Set(prev).add(key(kind, id)))
    } finally {
      setBusy(null)
    }
  }

  return {
    isBusy: (kind: Kind, id: number) => busy === key(kind, id),
    isDone: (kind: Kind, id: number) => done.has(key(kind, id)),
    follow: (id: number) =>
      run('follow', id, async () => {
        try {
          await followService.request(id)
        } catch (error: any) {
          // Already asked: the row just says so.
          if (error?.response?.status !== 409) {
            toast.error(said(error, "Couldn't follow. Try again."))
            throw error
          }
        }
        void queryClient.invalidateQueries({ queryKey: queryKeys.follows.state(id) })
      }).catch(() => undefined),
    joinPact: (id: number, isPublic = true) =>
      run('pact', id, async () => {
        try {
          await pactService.join(id)
          toast.success(isPublic ? 'Joined. Your moments here are public.' : 'Joined.')
          void queryClient.invalidateQueries({ queryKey: ['my-pacts'] })
          void queryClient.invalidateQueries({ queryKey: ['me-today'] })
        } catch (error) {
          toast.error(said(error, "Couldn't join. Try again."))
          throw error
        }
      }).catch(() => undefined),
    joinCircle: (id: number, name: string) =>
      run('circle', id, async () => {
        try {
          await circleService.join(id)
          toast.success(`You're in ${name}`)
          void queryClient.invalidateQueries({ queryKey: queryKeys.circles.list() })
        } catch (error) {
          toast.error(said(error, "Couldn't join. Try again."))
          throw error
        }
      }).catch(() => undefined),
  }
}
