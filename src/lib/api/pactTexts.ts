import { useQuery, useQueryClient } from '@tanstack/react-query'
import api, { pactService, type MomentReportReason } from '@/services/api'
import { queryKeys } from '@/lib/queryKeys'
import type { PhotoComment } from '@/components/PactGallery'

/** Words someone doing the pact posted without a photo. Never counts for the day or week. */
export interface PactText {
  id: number
  pact_id: number
  text: string
  gif: string | null
  /** 0 before the pact starts. */
  day_number: number | null
  created_at: string
  user_id: number
  username: string
  full_name: string | null
  avatar_url: string | null
  on_fire: boolean
  comment_count: number
  latest_comment: PhotoComment | null
  /** Its writer changed it after posting. */
  edited?: boolean
  /** Only its writer still sees one the team took down. */
  taken_down: { reason_label?: string; note?: string | null } | null
}

/** The server's limit (app/services/pact_texts.py). */
export const TEXT_MAX = 300

export const pactTextService = {
  list: async (pactId: number) => (await api.get(`/api/pacts/${pactId}/texts`, { params: { limit: 200 } })).data as PactText[],
  create: async (pactId: number, text: string, gif: string | null) => (await api.post(`/api/pacts/${pactId}/texts`, { text, gif })).data as PactText,
  edit: async (pactId: number, textId: number, text: string, gif: string | null) => (await api.patch(`/api/pacts/${pactId}/texts/${textId}`, { text, gif })).data as PactText,
  remove: async (pactId: number, textId: number) => (await api.delete(`/api/pacts/${pactId}/texts/${textId}`)).data,
  report: async (pactId: number, textId: number, reason: MomentReportReason, note?: string) =>
    (await api.post(`/api/pacts/${pactId}/texts/${textId}/report`, { reason, note: note || undefined })).data,
}

/** Every text on a pact, newest first. Under the pact's own key, so whatever refreshes the pact refreshes these. */
export function usePactTexts(pactId: number, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.pacts.detail(pactId), 'texts'],
    queryFn: () => pactTextService.list(pactId),
    enabled: pactId > 0 && enabled,
    staleTime: 30_000,
  })
}

/** After posting or deleting a text: the pact and every list its card is in. */
export function useRefreshTexts() {
  const queryClient = useQueryClient()
  return (pactId: number) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.pacts.detail(pactId) })
    void queryClient.invalidateQueries({ queryKey: queryKeys.pacts.comments(pactId) })
    void queryClient.invalidateQueries({ queryKey: ['my-pacts'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.feed.all })
    void queryClient.invalidateQueries({ queryKey: queryKeys.circles.all })
  }
}

/** The newest texts on a feed card's pact. */
export const textsOf = (pact: { recent_texts?: unknown }): PactText[] => (Array.isArray(pact?.recent_texts) ? (pact.recent_texts as PactText[]) : [])

/** Who can read a text on this pact: the same people who see its photos. */
export function textAudience(pact: any): string {
  if (pact?.media_locked) return 'Only people let into this pact can see it.'
  if (pact?.visibility === 'public') return 'Everyone can see it.'
  if (pact?.visibility === 'private') return 'Your followers can see it.'
  return `Only ${pact?.circle_name || pact?.circle || 'the circle'} can see it.`
}

/** The same line where only the pact's id is at hand (Home, the camera button): looked up once the writing opens. */
export function useTextAudience(pactId: number, known: string | null | undefined, open: boolean): string | null {
  const { data } = useQuery({
    queryKey: [...queryKeys.pacts.detail(pactId), 'audience'],
    queryFn: async () => textAudience((await pactService.getById(pactId)).data),
    enabled: open && !known && pactId > 0,
    staleTime: 5 * 60_000,
  })
  return known ?? data ?? null
}

export const writerFirstName = (text: Pick<PactText, 'full_name' | 'username'>) => String(text.full_name || text.username || 'Someone').trim().split(/\s+/)[0]
