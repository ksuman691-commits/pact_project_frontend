'use client'

import { useCallback, useRef, useState } from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { createStory, getFollowingMoments, getMyStoriesToday, getStoryViewers, getTodayStories, markStorySeen, putStoryVideo, requestStoryUploadUrl } from '@/lib/api/stories'
import { isStoriesUnavailable, storyErrorMessage, STORIES_ENABLED, STORY_MAX_SECONDS } from '@/lib/stories'
import { queryKeys } from '@/lib/queryKeys'
import api, { pactService } from '@/services/api'
import toast from 'react-hot-toast'
import { MOMENT_POSTED_EVENT } from '@/lib/push'
import { addPendingMoment, removePendingMoment } from '@/lib/pendingMoments'
import { useAuthStore } from '@/store/auth'

export const storyKeys = {
  all: ['stories'] as const,
  pactToday: (pactId: number) => ['stories', 'pact', pactId, 'today'] as const,
  mineToday: ['stories', 'me', 'today'] as const,
  followingToday: ['stories', 'following', 'today'] as const,
}

const todayQueryOptions = (pactId: number) => ({
  queryKey: storyKeys.pactToday(pactId),
  queryFn: () => getTodayStories(pactId),
  staleTime: 30_000,
  // A 404/501 means "not built yet" — retrying only delays the calm state.
  retry: (count: number, error: any) => !isStoriesUnavailable(error) && count < 1,
})

export function usePactStoriesToday(pactId: number, enabled = true) {
  const query = useQuery({ ...todayQueryOptions(pactId), enabled: STORIES_ENABLED && enabled && !!pactId })
  return { ...query, unavailable: query.isError && isStoriesUnavailable(query.error) }
}

/** Everything the viewer posted today, on any pact. Drives the "You" ring on Home. */
export function useMyStoriesToday() {
  return useQuery({
    queryKey: storyKeys.mineToday,
    queryFn: getMyStoriesToday,
    enabled: STORIES_ENABLED,
    staleTime: 30_000,
    retry: (count: number, error: any) => !isStoriesUnavailable(error) && count < 1,
  })
}

/** Live moments from people the viewer follows (free pacts open to followers only). */
/** Moments refresh this often while a Moments row is on screen (only when the tab is visible). */
export const LIVE_MOMENTS_POLL_MS = 60_000

export function useFollowingMoments(live = false) {
  return useQuery({
    queryKey: storyKeys.followingToday,
    queryFn: getFollowingMoments,
    enabled: STORIES_ENABLED,
    staleTime: 30_000,
    refetchInterval: live ? LIVE_MOMENTS_POLL_MS : false,
    retry: (count: number, error: any) => !isStoriesUnavailable(error) && count < 1,
  })
}

export function usePactsStoriesToday(pactIds: number[], live = false) {
  return useQueries({
    queries: pactIds.map((id) => ({ ...todayQueryOptions(id), enabled: STORIES_ENABLED && !!id, refetchInterval: live ? LIVE_MOMENTS_POLL_MS : (false as const) })),
  })
}

/** Who has watched one of the viewer's own moments. Polls gently while open. */
export function useStoryViewers(storyId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: ['stories', 'viewers', storyId],
    queryFn: () => getStoryViewers(storyId as number),
    enabled: STORIES_ENABLED && enabled && !!storyId,
    staleTime: 10_000,
    refetchInterval: enabled ? 20_000 : false,
    retry: false,
  })
}

/** Fire-and-forget; each story is reported at most once per page load. */
export function useMarkStorySeen() {
  const reported = useRef(new Set<number>())
  return useCallback((storyId: number) => {
    if (reported.current.has(storyId)) return
    reported.current.add(storyId)
    markStorySeen(storyId).catch(() => {
      reported.current.delete(storyId)
    })
  }, [])
}

export type PostPhase = 'idle' | 'requesting' | 'uploading' | 'saving' | 'done' | 'error'

function isRetryablePostError(error: any) {
  const status = error?.response?.status
  return error?.code === 'ECONNABORTED' || status == null || status === 408 || status >= 500
}

export function usePostStory(pactId: number) {
  const queryClient = useQueryClient()
  const [phase, setPhase] = useState<PostPhase>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [retryable, setRetryable] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  // The moment that was just posted, so the poster can ask a question on it.
  const [proofId, setProofId] = useState<number | null>(null)

  const post = useCallback(
    async ({ blob, contentType, durationSeconds, caption, gif, metricValue }: { blob: Blob; contentType: string; durationSeconds: number; caption?: string; gif?: string | null; metricValue?: number | null }) => {
      const note = caption?.trim() || undefined
      const extra = { gif: gif || null, metric_value: metricValue != null && Number.isFinite(metricValue) ? metricValue : null }
      setError(null)
      setRetryable(false)
      setProgress(0)
      setProofId(null)
      let postedId: number | null = null
      try {
        if (contentType.startsWith('image/')) {
          // Photo moments go through the pact's photo upload (checked for safety there),
          // and count for today's day like a video.
          setPhase('uploading')
          const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : contentType.includes('hei') ? 'heic' : 'jpg'
          const file = new File([blob], `moment.${extension}`, { type: contentType })
          const uploaded = await pactService.uploadProofFile(pactId, file, 'photo', note, undefined, setProgress, extra)
          postedId = Number((uploaded as any)?.data?.id) || null
          setProofId(postedId)
          setPhase('saving')
        } else {
          setPhase('requesting')
          const { upload_url, object_key } = await requestStoryUploadUrl(pactId, { content_type: contentType, size_bytes: blob.size })
          setPhase('uploading')
          await putStoryVideo(upload_url, blob, contentType, setProgress)
          setPhase('saving')
          const story = await createStory(pactId, {
            object_key,
            duration_seconds: Math.min(STORY_MAX_SECONDS, Math.max(1, Math.round(durationSeconds))),
            ...(note ? { caption: note } : {}),
            ...(extra.gif ? { gif: extra.gif } : {}),
            ...(extra.metric_value != null ? { metric_value: extra.metric_value } : {}),
          })
          postedId = Number((story as any)?.proof_id) || null
          setProofId(postedId)
        }
        // Show it on the card and the pact page right away, from this phone's own copy,
        // until the server's lists include it.
        if (postedId) {
          const me = useAuthStore.getState().user
          addPendingMoment({
            id: postedId,
            pactId,
            url: URL.createObjectURL(blob),
            type: contentType.startsWith('image/') ? 'image' : 'video',
            uploadedAt: new Date().toISOString(),
            uploader: me?.username ?? null,
            uploaderName: me?.full_name ?? null,
            caption: note ?? '',
            gif: extra.gif,
          })
        }
        setPhase('done')
        // The reminder sheet offers itself once, after a first check-in (src/components/ReminderPrompt.tsx).
        try {
          window.dispatchEvent(new CustomEvent(MOMENT_POSTED_EVENT, { detail: { pactId } }))
        } catch {
          // Old browsers without CustomEvent: nothing to offer.
        }
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: storyKeys.pactToday(pactId) }),
          queryClient.invalidateQueries({ queryKey: storyKeys.mineToday }),
          queryClient.invalidateQueries({ queryKey: queryKeys.pacts.detail(pactId) }),
          queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
          queryClient.invalidateQueries({ queryKey: ['me-today'] }),
          queryClient.invalidateQueries({ queryKey: ['cp-score'] }),
          queryClient.invalidateQueries({ queryKey: queryKeys.feed.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.circles.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.circles.lists() }),
        ])
      } catch (err) {
        // The photo upload is always there, so a 404 on it is a real error, not "coming soon".
        const isPhoto = contentType.startsWith('image/')
        setUnavailable(!isPhoto && isStoriesUnavailable(err))
        setError(isPhoto && isStoriesUnavailable(err) ? "Couldn't find this pact. Refresh and try again." : storyErrorMessage(err))
        setRetryable(isRetryablePostError(err))
        setPhase('error')
      }
    },
    [pactId, queryClient],
  )

  const reset = useCallback(() => {
    setPhase('idle')
    setProgress(0)
    setError(null)
    setRetryable(false)
    setProofId(null)
  }, [])

  return { phase, progress, error, retryable, unavailable, post, reset, proofId }
}

/** Delete one of your own moments (by its proof or its story) and refresh everything that shows it. */
export function useDeleteMoment() {
  const queryClient = useQueryClient()
  const [deleting, setDeleting] = useState(false)
  const remove = useCallback(
    async (target: { pactId: number; proofId?: number; storyId?: number }) => {
      setDeleting(true)
      try {
        if (target.proofId != null) {
          await api.delete(`/api/pacts/${target.pactId}/proofs/${target.proofId}`)
          removePendingMoment(target.proofId)
        }
        else if (target.storyId != null) await api.delete(`/api/stories/${target.storyId}`)
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: storyKeys.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.pacts.all }),
          queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
          queryClient.invalidateQueries({ queryKey: ['me-today'] }),
          queryClient.invalidateQueries({ queryKey: queryKeys.feed.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.circles.all }),
        ])
        return true
      } catch (error: any) {
        const detail = error?.response?.data?.detail
        toast.error(typeof detail === 'string' ? detail : 'Could not delete this moment. Try again.')
        return false
      } finally {
        setDeleting(false)
      }
    },
    [queryClient],
  )
  return { remove, deleting }
}
