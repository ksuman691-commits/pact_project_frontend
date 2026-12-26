'use client'

import { isFinishedPact } from '@/lib/pactOutcome'
import EmptyTicket from '@/components/ui/EmptyTicket'
import Panel from '@/components/ui/Panel'
import { isActive as isDareActive } from '@/lib/dareView'
import Link from 'next/link'
import TabTop, { TabLabel, TabSteps, tabCell, type TabStat } from '@/components/TabTop'
import { useCpScore } from '@/hooks/useCpScore'
import CpScorePopover from '@/components/profile/CpScorePopover'
import { useUserStats } from '@/hooks/useUserQueries'
import { useTodayStatus } from '@/hooks/useTodayStatus'
import { Suspense, useEffect, useMemo, useState } from 'react'
import ChatsList from '@/components/chat/ChatsList'
import { useMyChats } from '@/hooks/usePactChat'
import { useRouter } from 'next/navigation'
import { useTabSearchParams } from '@/components/tabs/tabPanel'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Eye, Flame, Gauge, Plus } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getMyWatching, withdrawAsk, type WatchRequest } from '@/lib/api/access'
import { DarePactCard } from '@/components/classic/PactCard'
import { pactAdvancedService, dareService, pactService } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import toast from 'react-hot-toast'
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import FeedPactCard from '@/components/FeedPactCard'
import { usePactsStoriesToday } from '@/hooks/useStories'
import { isStoriesUnavailable, STORIES_ENABLED } from '@/lib/stories'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory'
import { startsWhen } from '@/lib/startsWhen'
import { TAGLINE } from '@/lib/brand';
import PageSearch, { type PageSearchItem } from '@/components/search/PageSearch'
import { SearchThumb } from '@/components/search/SearchParts'
import { pactCover } from '@/lib/pactCover'
import { cleanTitle } from '@/lib/titleCase'
import { countsWeeks, slotOf, slotShort } from '@/lib/pactWhen';


// All = Watching + Active + Ended. The Streak box shows Active and the Completed box shows Ended, so
// only Watching and Chats have a button of their own, and only when there's something in them.
// Watching is pacts the viewer paid to watch and
// the creator accepted (plus open asks); once one ends it moves to Ended.
const filters = ['All', 'Active', 'Watching', 'Ended', 'Chats'] as const
const EXTRA_FILTERS = ['Watching', 'Chats'] as const

// useSearchParams() requires a Suspense boundary or `next build` fails.
export default function PactsTab() {
  return (
    <Suspense fallback={null}>
      <PactsTabInner />
    </Suspense>
  )
}

function SectionLabel({ label, count, note }: { label: string; count: number; note?: string }) {
  return (
    <TabLabel count={count} note={note}>
      {label}
    </TabLabel>
  )
}

/** Latest moment, else when the pact was made: the same order as Home's feed, so a new pact is on top. */
function lastActivityOf(p: any) {
  const times = [p.created_at, p.start_date, ...(Array.isArray(p.recent_proofs) ? p.recent_proofs.map((r: any) => r?.uploaded_at || r?.created_at) : [])]
    .map((t) => new Date(t || '').getTime())
    .filter((t) => !Number.isNaN(t))
  return times.length ? Math.max(...times) : 0
}

function PactsTabInner() {
  const searchParams = useTabSearchParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const [filter, setFilter] = useState<(typeof filters)[number]>('All')
  const [pactLimit, setPactLimit] = useState(30)
  const [scoreOpen, setScoreOpen] = useState(false)
  const chatsQuery = useMyChats()
  const chatsUnread = (chatsQuery.data || []).reduce((sum, c) => sum + (c.closed ? 0 : c.unread), 0)

  // /pacts?filter=Active seeds the tab on mount (stat card deep link).
  useEffect(() => {
    const filterParam = searchParams.get('filter')
    if (filterParam && (filters as readonly string[]).includes(filterParam)) {
      setFilter(filterParam as (typeof filters)[number])
    }
  }, [searchParams])

  const query = useQuery({
    queryKey: ['my-pacts', user?.id],
    queryFn: () => pactAdvancedService.getMyPacts(0, pactLimit),
    enabled: !!user?.id,
    placeholderData: (previousData) => previousData,
    // Coming back from a check-in or a new pact, the numbers must be current.
    refetchOnMount: 'always',
    staleTime: 30_000,
  })
  const watchingQuery = useQuery({
    queryKey: ['my-watching', user?.id],
    queryFn: getMyWatching,
    enabled: !!user?.id,
    placeholderData: (previousData) => previousData,
  })
  const daresQuery = useQuery({ queryKey: ['my-dares-page', user?.id], queryFn: () => dareService.getMine(0, 50), enabled: !!user?.id })

  const today = useTodayStatus()
  const pacts: any[] = query.data?.data || []
  const watchingAll: any[] = watchingQuery.data?.watching || []
  const requests: WatchRequest[] = watchingQuery.data?.requests || []

  // Turned-down asks can be dismissed; remembered on this device.
  const dismissKey = `dismissed-watch-requests:${user?.id ?? ''}`
  const [dismissed, setDismissed] = useState<string[]>([])
  useEffect(() => {
    try {
      setDismissed(JSON.parse(localStorage.getItem(dismissKey) || '[]'))
    } catch {
      setDismissed([])
    }
  }, [dismissKey])
  const requestId = (r: WatchRequest) => `${r.pact_id}:${r.created_at}`
  const visibleRequests = requests.filter((r) => r.status === 'pending' || !dismissed.includes(requestId(r)))
  const dismissRequest = (r: WatchRequest) => {
    const next = [...dismissed, requestId(r)]
    setDismissed(next)
    try {
      localStorage.setItem(dismissKey, JSON.stringify(next))
    } catch {}
  }
  const cancelRequest = async (r: WatchRequest) => {
    try {
      await withdrawAsk(r.pact_id)
      await watchingQuery.refetch()
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not cancel this request')
    }
  }
  const allDares: any[] = (daresQuery.data as any)?.data || []

  // A dare needs attention when the viewer sent it and it is still pending.
  const dareRows = useMemo(
    // The server may not have marked a dare expired yet, so the clock decides, as on the Dares page.
    () => allDares.filter((d) => d.creator_id === user?.id && d.status === 'pending' && !d.my_recipient_status && isDareActive(d)),
    [allDares, user?.id],
  )

  const isBroken = (p: any) => p.status === 'failed' || p.status === 'cancelled'
  // Live means active and its last day hasn't passed; anything past its end goes to Ended.
  const todayIso = new Date().toLocaleDateString('en-CA')
  const isActive = (p: any) => p.status === 'active' && (!p.end_date || String(p.end_date).slice(0, 10) > todayIso)

  const active = useMemo(
    () => {
      // Pacts you still have to check in on today come first, so the ones whose watch is filling up are on top.
      const waiting = new Set(today.pacts.filter((t) => !t.posted_today).map((t) => t.id))
      return pacts
        .filter((p) => isActive(p))
        .sort((a, b) => Number(waiting.has(Number(b.id))) - Number(waiting.has(Number(a.id))) || lastActivityOf(b) - lastActivityOf(a))
    },
    [pacts, today.pacts], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const broken = useMemo(() => pacts.filter((p) => isBroken(p)), [pacts]) // eslint-disable-line react-hooks/exhaustive-deps
  const finished = useMemo(
    () => pacts.filter((p) => !isActive(p) && !isBroken(p)),
    [pacts], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // Paid pacts: running ones are Watching, ended ones are Ended (they keep their Watching chip).
  const watchingLive = useMemo(() => watchingAll.filter((p) => isActive(p)), [watchingAll]) // eslint-disable-line react-hooks/exhaustive-deps
  const watchingEnded = useMemo(() => watchingAll.filter((p) => !isActive(p)), [watchingAll]) // eslint-disable-line react-hooks/exhaustive-deps
  const doneAll = useMemo(() => [...finished, ...broken, ...watchingEnded], [finished, broken, watchingEnded])

  const counts = {
    Active: pacts.filter((p) => isActive(p) && p.is_joined_by_me !== false).length,
    Watching: watchingAll.filter(isActive).length,
    Ended: pacts.filter((p) => !isActive(p)).length + watchingAll.filter((p) => !isActive(p)).length,
    Chats: chatsUnread,
  }
  const watchingHasNew = watchingAll.some((p) => isActive(p) && Number(p.watch?.new_moments ?? 0) > 0)

  const extraFilters = EXTRA_FILTERS.filter((item) => filter === item || (item === 'Watching' ? watchingAll.length > 0 || visibleRequests.length > 0 : (chatsQuery.data || []).length > 0))

  // What the search box looks through: yours first, running before ended, then the ones you watch.
  const searchItem = (p: any): PageSearchItem => {
    const live = isActive(p)
    const day = Number(p.current_day ?? 0)
    const total = Number(p.duration_days || 0)
    const watching = watchingAll.includes(p)
    const when = !live ? 'Ended' : day > 0 ? slotOf(day, total, countsWeeks(p)) : 'Starts soon'
    return {
      id: `${watching ? 'w' : 'p'}${p.id}`,
      title: cleanTitle(p.title),
      sub: [when, watching ? 'Watching' : p.circle_name || p.circle].filter(Boolean).join(' · '),
      href: `/pacts/${p.id}`,
      lead: <SearchThumb url={pactCover(p)} text={live && day > 0 ? slotShort(day, countsWeeks(p)) : cleanTitle(p.title).charAt(0).toUpperCase()} />,
      words: [p.creator_full_name, p.creator_username, p.circle_name, ...(Array.isArray(p.topics) ? p.topics : [])].filter(Boolean).join(' '),
    }
  }
  const searchItems = [...active, ...finished, ...broken, ...watchingLive, ...watchingEnded].map(searchItem)
  const waitingIds = new Set(today.pacts.filter((t) => !t.posted_today).map((t) => Number(t.id)))
  const waitingItems = active.filter((p) => waitingIds.has(Number(p.id))).map(searchItem)

  const showActive = filter === 'All' || filter === 'Active'
  const showWatching = filter === 'All' || filter === 'Watching'
  const showDone = filter === 'All' || filter === 'Ended'
  const showDares = filter === 'All' || filter === 'Active'

  const participantPacts = useMemo(() => pacts.filter((pact: any) => pact.is_joined_by_me !== false), [pacts])
  const allActive = useMemo(() => participantPacts.filter(isActive), [participantPacts]) // eslint-disable-line react-hooks/exhaustive-deps
  const activeIds = useMemo(() => allActive.map((p) => Number(p.id)), [allActive])
  const storyQueries = usePactsStoriesToday(STORIES_ENABLED ? activeIds : [])
  const storiesUnavailable = storyQueries.length > 0 && storyQueries.every((q) => q.isError && isStoriesUnavailable(q.error))
  const [capturePact, setCapturePact] = useState<any | null>(null)

  const joinCapturePact = async () => {
    if (!capturePact?.can_join) return false
    try {
      await pactService.join(Number(capturePact.id))
      await queryClient.invalidateQueries({ queryKey: ['my-pacts'] })
      setCapturePact((current: any) => current ? { ...current, is_joined_by_me: true, can_join: false, join_block_reason: 'already_joined' } : current)
      return true
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not join this pact')
      return false
    }
  }

  const activeShown = active.filter((pact: any) => pact.is_joined_by_me !== false)
  // Left today comes from the same "today" answer Home uses, so it drops the moment you check in anywhere.
  const leftToday = today.isLoading || (today.pacts.length === 0 && today.upcoming.length > 0) ? null : today.pacts.filter((p) => !p.posted_today).length
  const nothingToShow =
    (!showActive || activeShown.length === 0) &&
    (!showWatching || (watchingLive.length === 0 && (filter !== 'Watching' || visibleRequests.length === 0))) &&
    (!showDares || dareRows.length === 0) &&
    (!showDone || doneAll.length === 0)

  // The three numbers that say how you're doing, not just what's open:
  // your streak (and whether today keeps it), how many pacts you actually
  // finished, and your public CP Score. Active count lives in the line above.
  const statsQuery = useUserStats(Number(user?.id || 0))
  const userStats: any = (statsQuery.data as any)?.data
  const streak = userStats ? Number(userStats.current_streak ?? 0) : null
  const bestStreak = Number(userStats?.longest_streak_days ?? 0)
  const score = useCpScore(user?.id)
  const endedMine = participantPacts.filter((p) => !isActive(p) && p.status !== 'cancelled')
  const kept = endedMine.filter(isFinishedPact).length
  const runningCount = counts.Active
  const nothingYet = query.isSuccess && pacts.length === 0 && watchingAll.length === 0

  const streakSub =
    streak == null
      ? ' '
      : runningCount === 0
        ? bestStreak > 0 ? `Best ${bestStreak} days` : 'Start a pact'
        : leftToday != null && leftToday > 0
          ? streak > 0 ? 'Post to keep it' : 'Post to start'
          : leftToday === 0
            ? 'Safe for today'
            : bestStreak > 0 ? `Best ${bestStreak} days` : ' '
  const scoreData = score.data
  const scoreValue = scoreData && scoreData.status !== 'unavailable' && scoreData.score != null ? Math.round(scoreData.score) : null
  // Three numbers, one word each: tap Streak for the running ones, Completed for the ended ones.
  const topStats: TabStat[] = [
    {
      key: 'streak',
      label: 'Streak',
      value: streak,
      icon: <Flame className="text-[var(--ink)]" strokeWidth={2.6} fill="#F97316" aria-hidden="true" />,
      iconBg: '#FFE4C7',
      hint: `Days in a row you showed up. ${streakSub}. Shows your active pacts`,
      selected: filter === 'Active',
      onSelect: () => setFilter(filter === 'Active' ? 'All' : 'Active'),
    },
    {
      key: 'kept',
      label: 'Completed',
      value: query.isSuccess ? kept : null,
      icon: <Check className="text-white" strokeWidth={4} aria-hidden="true" />,
      iconBg: '#16A34A',
      hint: `Pacts you completed, of ${endedMine.length} ended. Shows your ended pacts`,
      selected: filter === 'Ended',
      onSelect: () => setFilter(filter === 'Ended' ? 'All' : 'Ended'),
    },
    {
      key: 'score',
      label: 'CP Score',
      value: scoreValue,
      icon: <Gauge className="text-white" strokeWidth={2.8} aria-hidden="true" />,
      iconBg: 'var(--pacts)',
      hint: 'Your public reliability score, 0 to 100. Opens a quick look',
      onSelect: () => setScoreOpen(true),
    },
  ]

  const heroLine = !query.isSuccess
    ? query.isError ? 'Couldn\'t load your pacts' : 'Loading your pacts…'
    : nothingYet
      ? 'Say it. Show up. Keep it.'
      : runningCount === 0
        ? 'Nothing running. Start the next one.'
        : <><b>{runningCount} running.</b> {leftToday === 0 ? 'All checked in.' : leftToday != null ? `${leftToday} still to post.` : 'Show up to keep them.'}</>

  return (
    <main className="cp-tight min-h-screen pb-[100px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <TabTop
          tone="navy"
          title="Pacts"
          label="How you're doing"
          line={heroLine}
          busy={query.isFetching || statsQuery.isFetching}
          ready={query.isSuccess}
          action={{ label: 'New pact', href: '/pacts/create', icon: <Plus strokeWidth={3} aria-hidden="true" /> }}
          stats={nothingYet ? undefined : topStats}
        />
        {nothingYet && (
          <TabSteps
            steps={[
              { title: 'Say it', body: 'One goal, a number of days' },
              { title: 'Show up', body: 'A photo or clip each time' },
              { title: 'Keep it', body: 'Finish and your score climbs' },
            ]}
          />
        )}

        {(() => {
          const cells = extraFilters.map((item) => {
            const count = counts[item]
            const selected = filter === item
            return (
              <button key={item} type="button" onClick={() => setFilter(selected ? 'All' : item)} aria-pressed={selected} className={`${tabCell(selected)} first:border-l-[var(--ink)]`}>
                {item === 'Watching' && watchingHasNew && <span className="size-[7px] rounded-full bg-[#E5363B]" aria-label="New moments" />}
                {item}
                {item === 'Chats'
                  ? count > 0 && <span className="rounded-full bg-[#E5363B] px-1.5 text-[11.5px] text-white">{count}</span>
                  : query.isSuccess && <span className="opacity-65">{count}</span>}
              </button>
            )
          })
          return searchItems.length > 4 ? (
            <PageSearch
              flat
              tone="navy"
              label="Search your pacts"
              placeholder="Search your pacts"
              storageKey="cp:pact-search-recent"
              items={searchItems}
              suggested={{ title: waitingItems.length ? 'Not posted today' : 'Your pacts', items: (waitingItems.length ? waitingItems : searchItems).slice(0, 5) }}
              empty={(q) => ({
                title: `You have no pact called “${q}”`,
                body: 'Start one, or see who else is doing it.',
                primary: { label: q.length <= 18 ? `Start a “${q}” pact` : 'Start this pact', run: () => router.push(`/pacts/create?note=${encodeURIComponent(q)}`) },
                everywhere: { label: "Search everyone's pacts", kind: 'pacts' },
              })}
              trailing={cells}
            />
          ) : cells.length > 0 ? (
            <nav className="flex border-b border-[var(--ink)] [&>button]:flex-1 [&>button:first-child]:border-l-0" aria-label="More of your pacts">{cells}</nav>
          ) : null
        })()}

        {filter === 'Chats' ? (
          <ChatsList />
        ) : (
        <>
        {query.isError && (
          <div className="p-3">
            <EmptyTicket tone="over" title="Couldn't load your pacts" body="They're safe. Check your internet and try again.">
              <button type="button" onClick={() => query.refetch()} className="h-12 rounded-full bg-[var(--navy)] px-6 text-[15px] font-extrabold text-white">
                Try again
              </button>
            </EmptyTicket>
          </div>
        )}

        {query.isLoading ? (
          <div aria-busy="true" aria-label="Loading pacts">
            {[0, 1].map((i) => (
              <div key={i} className="border-b border-[var(--ink)] bg-white">
                <div className="pact-shimmer aspect-[16/10]" />
                <div className="flex items-center gap-3 p-3.5">
                  <div className="pact-shimmer h-4 flex-1 rounded-full" />
                  <div className="pact-shimmer h-11 w-28 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : nothingToShow && !query.isError && filter === 'Watching' ? (
          <div className="p-3">
            <EmptyTicket tone="pact" icon={<Eye className="size-9" strokeWidth={1.9} aria-hidden="true" />} title="Pacts you watch live here" body="When you pay to watch a pact and the creator accepts you, it shows up here, and it stays at the top of your feed.">
              <Link href="/feed?paid=1" className="flex h-12 items-center rounded-full bg-[var(--navy)] px-6 text-[15px] font-extrabold text-white">
                Browse the feed
              </Link>
            </EmptyTicket>
          </div>
        ) : nothingToShow && !query.isError ? (
          <div className="p-3">
            {pacts.length === 0 && watchingAll.length === 0 ? (
              <EmptyTicket tone="pact" animateKey={filter} title={TAGLINE} body="A pact is one thing you'll do for a set number of days, with a photo each day to show for it.">
                <Link href="/pacts/create" className="flex h-12 items-center gap-2 rounded-full bg-[var(--navy)] px-6 text-[15px] font-extrabold text-white">
                  <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
                  Make your first pact
                </Link>
              </EmptyTicket>
            ) : (
              <EmptyTicket tone="pact" animateKey={filter} title={filter === 'Ended' ? 'No ended pacts yet' : filter === 'Active' ? 'No active pacts right now' : 'Nothing here right now'}>
                <button type="button" onClick={() => setFilter('All')} className="h-12 rounded-full border-[1.5px] border-[var(--ink)] px-6 text-[15px] font-bold">
                  Show all pacts
                </button>
              </EmptyTicket>
            )}
          </div>
        ) : (
          <div>
            {showWatching && filter === 'Watching' && visibleRequests.length > 0 && (
              <>
                <Panel className="m-3" title="Asked to watch" aside={<span className="text-[14px] font-bold tabular-nums">{visibleRequests.length}</span>}>
                  {visibleRequests.map((r) => (
                    <div key={requestId(r)} className="flex items-center gap-3 px-4 py-3">
                      <Link href={`/pacts/${r.pact_id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--navy)] text-[13px] font-extrabold text-white">
                          {r.creator?.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={r.creator.avatar_url} alt="" className="size-full object-cover" />
                          ) : (
                            (r.creator?.full_name || r.creator?.username || '?').slice(0, 1).toUpperCase()
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-extrabold">{r.pact_title}</span>
                          <span className="block truncate text-[12.5px] text-[var(--muted)]">
                            {r.status === 'pending'
                              ? `Waiting for ${r.creator?.full_name || `@${r.creator?.username ?? 'the creator'}`}`
                              : `Not approved by ${r.creator?.full_name || `@${r.creator?.username ?? 'the creator'}`}`}
                          </span>
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => (r.status === 'pending' ? void cancelRequest(r) : dismissRequest(r))}
                        className="h-10 shrink-0 rounded-full border-[1.5px] border-[var(--ink)] px-3.5 text-[13.5px] font-bold text-[var(--ink)]"
                      >
                        {r.status === 'pending' ? 'Cancel' : 'Dismiss'}
                      </button>
                    </div>
                  ))}
                </Panel>
              </>
            )}

            {showWatching && watchingLive.length > 0 && (
              <>
                <SectionLabel label={filter === 'Watching' ? 'Watching now' : 'Watching'} count={watchingLive.length} />
                {watchingLive.map((pact) => (
                  <div key={pact.id}>
                    <FeedPactCard pact={pact} canReport={false} />
                  </div>
                ))}
              </>
            )}

            {showActive && activeShown.length > 0 && <SectionLabel label="Active" count={activeShown.length} />}
            {showActive &&
              activeShown.map((pact) => {
                const stories = storyQueries[activeIds.indexOf(Number(pact.id))]?.data
                const postedToday = stories ? stories.some((story: any) => story.user_id === user?.id) : undefined
                return (
                  <div key={pact.id} className="cp-rise-in" style={{ ['--i' as string]: Math.min(activeShown.indexOf(pact), 6) }}>
                    <FeedPactCard
                      pact={pact}
                      postedToday={postedToday}
                      onAddMoment={() => (STORIES_ENABLED && !storiesUnavailable ? setCapturePact(pact) : router.push(`/pacts/${pact.id}`))}
                    />
                  </div>
                )
              })}

            {showDares && dareRows.length > 0 && (
              <div className="divide-y divide-[var(--hairline)] border-b border-[var(--ink)] px-2">
                {dareRows.map((dare) => (
                  <DarePactCard key={dare.id} dare={dare} />
                ))}
              </div>
            )}

            {showDone && doneAll.length > 0 && <SectionLabel label="Ended" count={doneAll.length} note={`${doneAll.filter(isFinishedPact).length} finished`} />}
            {showDone &&
              doneAll.map((pact) => (
                <div key={pact.id}>
                  <FeedPactCard pact={pact} />
                </div>
              ))}
            {pacts.length >= pactLimit && pactLimit < 100 && (
              <button
                type="button"
                onClick={() => setPactLimit((current) => (current === 30 ? 60 : 100))}
                disabled={query.isFetching}
                className="mx-auto my-3 flex h-11 items-center rounded-full border-[1.5px] border-[var(--navy)] px-5 text-[14px] font-semibold text-[var(--navy)] disabled:opacity-60"
              >
                {query.isFetching ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        )}
        </>
        )}
      </div>
      {STORIES_ENABLED && capturePact && (
        <StoryCaptureSheet isOpen onClose={() => setCapturePact(null)} pactId={Number(capturePact.id)} pactTitle={capturePact.title} notePrompt={dayNotePromptFor(capturePact)} metricUnit={metricUnit(capturePact?.title)} starts={startsWhen(capturePact)} canJoin={Boolean(capturePact.can_join)} onJoin={joinCapturePact} />
      )}
      <CpScorePopover
        open={scoreOpen}
        onClose={() => setScoreOpen(false)}
        data={scoreData}
        anchorKey="score"
        fullHref={(user as any)?.username ? `/profile/${(user as any).username}/score` : '/profile'}
      />
    </main>
  )
}
