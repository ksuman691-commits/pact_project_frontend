'use client'

// Cache bust: 2024-07-07 08:40
import React, { useEffect, useMemo, useState } from 'react'
import { usePersonalizedFeed } from '@/hooks/useFeedQueries'
import { useSkipPact } from '@/hooks/usePactActions'
import { useInView } from 'react-intersection-observer'
import FeedPactCard from './FeedPactCard'
import { useRouter } from 'next/navigation'

const mockPacts = [
  {
    id: 1,
    creator: 'Aniket',
    avatar: '🔥',
    title: 'Ship MVP in 7 days',
    category: 'Startup',
    daysTotal: 7,
    daysCurrent: 2,
    supportPool: 42000,
    confidence: 73,
    support_count: 3420,
    timeRemaining: '2d 14h',
    progressPercentage: 28,
    proofClips: [
      { day: 1, type: 'coding', text: 'Started backend setup' },
      { day: 2, type: 'checkpoint', text: 'API endpoints complete' },
    ],
    userVote: null,
  },
  {
    id: 2,
    creator: 'Priya',
    avatar: '💪',
    title: 'Lose 5kg in 60 days',
    category: 'Fitness',
    daysTotal: 60,
    daysCurrent: 11,
    supportPool: 28500,
    confidence: 82,
    support_count: 5643,
    timeRemaining: '49d 3h',
    progressPercentage: 18,
    proofClips: [
      { day: 3, type: 'scale', text: '68kg (down 0.8kg)' },
      { day: 11, type: 'scale', text: '67.1kg (down 1.7kg)' },
    ],
    userVote: null,
    is_joined_by_me: true,
    active_cheer_count: 214,
  },
  {
    id: 3,
    creator: 'Rohan',
    avatar: '📚',
    title: '100 consecutive days of code',
    category: 'Coding',
    daysTotal: 100,
    daysCurrent: 34,
    supportPool: 15800,
    confidence: 65,
    support_count: 4120,
    timeRemaining: '66d 18h',
    progressPercentage: 34,
    proofClips: [
      { day: 1, type: 'code', text: 'Day 1 complete' },
      { day: 34, type: 'code', text: 'Halfway there!' },
    ],
    userVote: 'skip',
  },
]

interface PactFeedProps {
  showMockData?: boolean
  category?: string
  /** Only pacts you can pay to watch. */
  paidOnly?: boolean
  onBusyChange?: (busy: boolean) => void
  onCreatePact?: () => void
  /** Pact id to give a one-time glow entrance (e.g. just returned from Create Pact). */
  highlightPactId?: string | number | null
  /**
   * Hands the current refetch function up to the parent page so it can drive
   * a PullToRefresh wrapper that spans the whole scrollable page (header +
   * feed), not just this component's own markup. Called whenever `refetch`
   * is (re)created, mirroring the `onBusyChange` pattern above.
   */
  onRefreshReady?: (refetch: () => Promise<unknown>) => void
  // Force rebuild v2
  }

const normalizeVote = (vote: unknown): string | null => {
  if (typeof vote !== 'string') return null
  if (vote === 'doubt') return 'skip'
  return vote
}

// Kept in sync with the CATEGORIES list in TopNav.tsx.
const categoryLabelMap: Record<string, string> = {
  all: 'all pacts',
  trending: 'trending pacts',
  fitness: 'Fitness',
  startup: 'Build & Money',
  coding: 'Coding',
  creator: 'Create',
  study: 'Learning',
  habits: 'Habits',
  social: 'Social',
}

export default function PactFeed({
  showMockData = false,
  category = 'all',
  paidOnly = false,
  onBusyChange,
  onCreatePact,
  highlightPactId = null,
  onRefreshReady,
}: PactFeedProps) {
  const router = useRouter()
  const [pacts, setPacts] = useState(showMockData ? mockPacts : [])
  const { ref, inView } = useInView()
  const normalizedCategory = (category || 'all').toLowerCase()

  // Fetch feed data with infinite scroll (will integrate with API later)
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isFetching, isError, refetch } =
    usePersonalizedFeed(normalizedCategory, paidOnly)

  const isBusy = isLoading || isFetching || isFetchingNextPage

  useEffect(() => {
    onBusyChange?.(isBusy)
  }, [isBusy, onBusyChange])

  useEffect(() => {
    onRefreshReady?.(refetch)
  }, [refetch, onRefreshReady])

  useEffect(() => {
    if (!showMockData) {
      setPacts([])
    }
  }, [normalizedCategory, paidOnly, showMockData])

  const skipMutation = useSkipPact()

  // Trigger load more when near bottom
  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage()
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage])

  // Use API data when available. Mock data is opt-in only for isolated UI previews.
  useEffect(() => {
    if (!data?.pages) {
      if (!showMockData) {
        setPacts([])
      }
      return
    }

    const apiPacts = data.pages.flatMap((page: any) => page.data ?? [])
    if (apiPacts.length > 0) {
      const unskippedPacts = apiPacts.filter((pact: any) => {
        const existingVote = normalizeVote(pact.user_vote ?? pact.userVote)
        return existingVote !== 'skip'
      })
      setPacts(unskippedPacts)
    } else if (!showMockData) {
      setPacts([])
    }
  }, [data, showMockData])

  const emptyStateTitle = useMemo(() => {
    if (paidOnly) return 'No Paid Pacts To Watch Right Now'
    if (normalizedCategory === 'trending') return 'Your Trending Pact Space'
    if (normalizedCategory === 'all') return 'Your Pact Feed'
    return `${categoryLabelMap[normalizedCategory] ?? 'Your Pact'} Space`
  }, [normalizedCategory, paidOnly])

  const emptyStateMessage = useMemo(
    () =>
      paidOnly
        ? 'When a creator makes a pact you can pay to watch, it shows up here.'
        : normalizedCategory === 'trending'
        ? 'Create a pact and give your circles something new to rally around.'
        : 'Create a pact to start your next accountability journey with your circles.',
    [normalizedCategory, paidOnly],
  )

  const handleVote = async (pactId: number, _voteType: 'skip') => {
    await skipMutation.mutateAsync(pactId)
  }

  const removePact = (pactId: number) => {
    setPacts((prev) => prev.filter((p) => p.id !== pactId))
  }

  return (
    <div id="pact-feed-list" className="space-y-4 scroll-mt-6">
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="pact-card rounded-[24px] overflow-hidden">
              <div className="pact-shimmer h-24" />
              <div className="p-4 space-y-3">
                <div className="pact-shimmer h-5 w-2/3 rounded" />
                <div className="pact-shimmer h-4 w-1/2 rounded" />
                <div className="pact-shimmer h-32 rounded-[24px]" />
                <div className="pact-shimmer h-10 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : isError && pacts.length === 0 ? (
        <div className="pact-card rounded-[24px] px-5 py-10 text-center">
          <p className="text-lg font-bold text-[var(--pact-text)]">The feed did not load</p>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-[var(--pact-text-dim)]">
            The server took too long to answer. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center px-5 py-3 rounded-full font-bold transition-colors disabled:opacity-60"
            style={{ background: 'var(--pact-pink)', color: 'var(--pact-bg)' }}
          >
            {isFetching ? 'Retrying…' : 'Tap to retry'}
          </button>
        </div>
      ) : pacts.length === 0 ? (
        <div className="pact-card rounded-[24px] px-5 py-10 text-center">
          <p className="text-lg font-bold text-[var(--pact-text)]">{emptyStateTitle}</p>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-[var(--pact-text-dim)]">{emptyStateMessage}</p>
          <button
            onClick={() => (paidOnly ? router.push('/feed') : onCreatePact ? onCreatePact() : router.push('/pacts/create'))}
            className=" mt-6 inline-flex items-center justify-center px-5 py-3 rounded-full font-bold transition-colors"
            style={{ background: 'var(--pact-pink)', color: 'var(--pact-bg)' }}
          >
            {paidOnly ? 'Show all pacts' : 'Create Pact'}
          </button>
        </div>
      ) : (
        pacts.map((pact, index) => {
        const isNew = highlightPactId != null && String(pact.id) === String(highlightPactId)
        return (
        <div
          key={pact.id}
          data-home-snap
          // The feed's 16 px padding is cancelled so a photo card runs edge to edge (cards without a photo keep a 6 px margin).
          className={`-mx-4 ${isNew ? 'pact-new-item' : 'pact-list-item'}`}
          style={isNew ? undefined : { animationDelay: `${Math.min(index, 8) * 40}ms` }}
        >
        <FeedPactCard
          pact={pact}
          edgeToEdge
          userVote={pact.userVote || (pact as any).user_vote}
          onVote={handleVote}
          onDismiss={removePact}
          onProofUpload={(pactId, uploadedProof) => {
            if (!uploadedProof) return
            setPacts((prev) =>
              prev.map((p) =>
                p.id === pactId
                  ? (() => {
                      const currentPact = p as any
                      return {
                        ...currentPact,
                        proof_url: uploadedProof.proof_url || uploadedProof.file_url || currentPact.proof_url,
                        proof_type: uploadedProof.proof_type || currentPact.proof_type,
                        latest_proof_caption: uploadedProof.caption || currentPact.latest_proof_caption,
                        latest_proof_upload_date:
                          uploadedProof.uploaded_at || uploadedProof.created_at || currentPact.latest_proof_upload_date,
                        proof_count: Number(currentPact.proof_count ?? 0) + 1,
                      }
                    })()
                  : p
              )
            )
          }}
        />
        </div>
        )
        })
      )}

      {/* Infinite scroll trigger */}
      <div ref={ref} className="py-4 text-center">
        {isFetchingNextPage && !isLoading && <p className="text-[var(--pact-text-dim)]">Loading more...</p>}
        {!hasNextPage && pacts.length > 0 && (
          <p className="text-[var(--pact-text-faint)] text-sm">No more pacts to load</p>
        )}
      </div>
    </div>
  )
}
