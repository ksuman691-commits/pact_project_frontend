'use client'

import { isFinishedPact } from '@/lib/pactOutcome'
import { isActive as isDareActive } from '@/lib/dareView'
import Link from 'next/link'
import CircleMark from '@/components/brand/CircleMark'
import PageHero from '@/components/PageHero'
import HeroStats, { HeroSteps, type HeroStat } from '@/components/HeroStats'
import { MarkProgress } from '@/components/brand/CircleMark'
import { useCpScore } from '@/hooks/useCpScore'
import { CheckBadge, CP_METALS, CpClockBadge, cpMetal, FlameBadge } from '@/components/hero/HeroBadges'
import CpScorePopover from '@/components/profile/CpScorePopover'
import { useUserStats } from '@/hooks/useUserQueries'
import { useTodayStatus } from '@/hooks/useTodayStatus'
import { Suspense, useEffect, useMemo, useState } from 'react'
import ChatsList from '@/components/chat/ChatsList'
import { useMyChats } from '@/hooks/usePactChat'
import { useRouter } from 'next/navigation'
import { useTabSearchParams } from '@/components/tabs/tabPanel'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, Check, Eye, Megaphone, Plus } from 'lucide-react'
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
import { TAGLINE } from '@/lib/brand';
import PageSearch, { type PageSearchItem } from '@/components/search/PageSearch'
import { SearchThumb } from '@/components/search/SearchParts'
import { pactCover } from '@/lib/pactCover'
import { cleanTitle } from '@/lib/titleCase'


// All = Watching + Active + Ended. Watching is pacts the viewer paid to watch and
// the creator accepted (plus open asks); once one ends it moves to Ended.
const filters = ['All', 'Active', 'Watching', 'Ended', 'Chats'] as const

// useSearchParams() requires a Suspense boundary or `next build` fails.
export default function PactsTab() {
  return (
    <Suspense fallback={null}>
      <PactsTabInner />
    </Suspense>
  )
}

function SectionLabel({ label, count, tone, muted, note }: { label: string; count: number; tone?: 'navy'; muted?: boolean; note?: string }) {
  return (
    <h2
      className={`px-2 pt-3 text-[13px] font-bold ${tone === 'navy' ? 'text-[var(--navy)]' : muted ? 'text-[var(--muted)]' : 'text-[var(--ink)]'}`}
    >
      {label} <span className="font-bold text-[var(--muted)]">{count}</span>
      {note && <span className="ml-1.5 font-semibold normal-case tracking-normal text-[var(--muted)]">· {note}</span>}
    </h2>
  )
}

/** The CP Score's last weeks as a small line. */
function Sparkline({ points }: { points: number[] }) {
  const pts = points.slice(-20)
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const span = Math.max(1, max - min)
  const w = 34
  const h = 16
  const d = pts.map((v, i) => `${i === 0 ? 'M' : 'L'}${((i / (pts.length - 1)) * w).toFixed(1)} ${(h - ((v - min) / span) * h).toFixed(1)}`).join(' ')
  const up = pts[pts.length - 1] >= pts[0]
  return (
    <svg width={w} height={h + 2} viewBox={`0 -1 ${w} ${h + 2}`} aria-hidden="true" className="overflow-visible">
      <path d={d} fill="none" stroke={up ? '#4ADE80' : '#FF8A80'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="cp-draw-line" pathLength={1} />
      <circle cx={w} cy={h - ((pts[pts.length - 1] - min) / span) * h} r={2.6} fill="#fff" />
    </svg>
  )
}

/** Latest moment, else when the pact was made: the same order as Home's feed, so a new pact is on top. */
function lastActivityOf(p: any) {
  const times = [p.created_at, p.start_date, ...(Array.isArray(p.recent_proofs) ? p.recent_proofs.map((r: any) => r?.uploaded_at || r?.created_at) : [])]
    .map((t) => new Date(t || '').getTime())
    .filter((t) => !Number.isNaN(t))
  return times.length ? Math.max(...times) : 0
}

function summaryLine(going: number, waiting: number, broken: number) {
  const parts = [
    going > 0 ? `${going} going` : null,
    waiting > 0 ? `${waiting} waiting on a reply` : null,
    broken > 0 ? `${broken} broken` : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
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
  const countAll = counts.Active + counts.Watching + counts.Ended
  const watchingHasNew = watchingAll.some((p) => isActive(p) && Number(p.watch?.new_moments ?? 0) > 0)

  // What the search box looks through: yours first, running before ended, then the ones you watch.
  const searchItem = (p: any): PageSearchItem => {
    const live = isActive(p)
    const day = Number(p.current_day ?? 0)
    const total = Number(p.duration_days || 0)
    const watching = watchingAll.includes(p)
    const when = !live ? 'Ended' : day > 0 ? (total ? `Day ${day} of ${total}` : `Day ${day}`) : 'Starts soon'
    return {
      id: `${watching ? 'w' : 'p'}${p.id}`,
      title: cleanTitle(p.title),
      sub: [when, watching ? 'Watching' : p.circle_name || p.circle].filter(Boolean).join(' · '),
      href: `/pacts/${p.id}`,
      lead: <SearchThumb url={pactCover(p)} text={live && day > 0 ? `D${day}` : cleanTitle(p.title).charAt(0).toUpperCase()} />,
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
  const summary = summaryLine(
    participantPacts.filter(isActive).length,
    dareRows.length,
    participantPacts.filter(isBroken).length,
  )

  const allActive = useMemo(() => participantPacts.filter(isActive), [participantPacts]) // eslint-disable-line react-hooks/exhaustive-deps
  const activeIds = useMemo(() => allActive.map((p) => Number(p.id)), [allActive])
  const storyQueries = usePactsStoriesToday(STORIES_ENABLED ? activeIds : [])
  const storiesUnavailable = storyQueries.length > 0 && storyQueries.every((q) => q.isError && isStoriesUnavailable(q.error))
  const storiesKnown = storyQueries.length > 0 && storyQueries.every((q) => q.isSuccess)
  const postedCount = storiesKnown ? storyQueries.filter((q) => q.data?.some((s) => s.user_id === user?.id)).length : null
  const storySummary = `${allActive.length} active ${allActive.length === 1 ? 'pact' : 'pacts'}.${
    postedCount != null ? ` ${postedCount} ${postedCount === 1 ? 'moment' : 'moments'} shared today.` : ''
  }`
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
  const leftToday = today.isLoading ? null : today.pacts.filter((p) => !p.posted_today).length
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
  const keptRate = endedMine.length ? kept / endedMine.length : 0
  // "First one ends in 12 days": the soonest end among your running pacts.
  const soonestEndDays = participantPacts
    .filter(isActive)
    .map((p) => (p.end_date ? Math.ceil((new Date(`${String(p.end_date).slice(0, 10)}T00:00:00`).getTime() - Date.now()) / 86_400_000) : null))
    .filter((d): d is number => d != null && d >= 0)
    .sort((x, y) => x - y)[0]
  const firstEndsSub =
    soonestEndDays == null ? 'Finish one to count it' : soonestEndDays === 0 ? 'Your first one ends today' : soonestEndDays === 1 ? 'Your first one ends tomorrow' : `First one ends in ${soonestEndDays} days`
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
  const scoreSub = !scoreData
    ? ' '
    : scoreValue == null
      ? 'Not rated yet'
    : [scoreData.is_new ? 'New' : scoreData.band, scoreData.change_30d ? `${scoreData.change_30d > 0 ? '▲' : '▼'}${Math.abs(scoreData.change_30d)} in 30 days` : null].filter(Boolean).join(' · ') || ' '

  const heroStats: HeroStat[] = [
    {
      key: 'streak',
      label: 'Streak',
      value: streak,
      unit: streak === 1 ? 'day' : 'days',
      sub: streakSub,
      icon: <FlameBadge />,
      hint: 'Days in a row you showed up. Shows your active pacts',
      selected: filter === 'Active',
      onSelect: () => setFilter(filter === 'Active' ? 'All' : 'Active'),
    },
    {
      key: 'kept',
      label: 'Completed',
      value: query.isSuccess ? kept : null,
      unit: endedMine.length ? `of ${endedMine.length}` : undefined,
      sub: endedMine.length ? `${Math.round(keptRate * 100)}% kept` : firstEndsSub,
      icon: <CheckBadge />,
      // No ring at 0%: an empty ring read as a grey blob.
      visual: endedMine.length && kept > 0 ? <MarkProgress value={keptRate} size={22} color="#4ADE80" track="rgba(255,255,255,0.18)" /> : undefined,
      hint: 'Ended pacts you completed. Shows your ended pacts',
      selected: filter === 'Ended',
      onSelect: () => setFilter(filter === 'Ended' ? 'All' : 'Ended'),
    },
    {
      key: 'score',
      label: 'CP Score',
      value: scoreValue,
      sub: scoreSub,
      icon: <CpClockBadge value={scoreValue} />,
      visual: scoreData?.trend && scoreData.trend.length > 1 ? <Sparkline points={scoreData.trend.map((t) => t.score)} /> : undefined,
      hint: 'Your public reliability score, 0 to 100. Opens a quick look',
      onSelect: () => setScoreOpen(true),
      valueColor: scoreValue != null ? CP_METALS[cpMetal(scoreValue)].onNavy : undefined,
      selected: false,
    },
  ]

  const heroLine = !query.isSuccess
    ? 'Loading your pacts…'
    : nothingYet
      ? 'Make one promise. Show up once a day. Your circle sees it.'
      : runningCount === 0
        ? <><b>Nothing running right now.</b> Start the next one.</>
        : <><b>{runningCount} {runningCount === 1 ? 'pact' : 'pacts'} running.</b> {leftToday === 0 ? 'Every one checked in today.' : 'Show up once a day to keep them.'}</>

  return (
    <main className="min-h-screen bg-[var(--paper)] pb-[120px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <PageHero
          tone="navy"
          title="Pacts"
          tagline="Promises you keep, out loud"
          line={heroLine}
          busy={query.isFetching || statsQuery.isFetching}
          action={nothingYet ? undefined : { label: 'New pact', href: '/pacts/create', icon: <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" /> }}
        >
          {nothingYet ? (
            <>
              <HeroSteps
                tone="navy"
                steps={[
                  { icon: <Megaphone className="size-4" strokeWidth={2.4} />, title: 'Say it', body: 'One goal, a number of days' },
                  { icon: <Camera className="size-4" strokeWidth={2.4} />, title: 'Show up', body: 'A photo or clip each day' },
                  { icon: <Check className="size-4" strokeWidth={3} />, title: 'Keep it', body: 'Finish and your score climbs' },
                ]}
              />
              <HeroStats tone="navy" label="Start" stats={[]} action={{ label: 'Make your first pact', href: '/pacts/create', icon: <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" /> }} />
            </>
          ) : (
            <HeroStats
              tone="navy"
              label="How you're doing"
              stats={heroStats}
              ready={query.isSuccess}
            />
          )}
        </PageHero>

        <div className="h-4" />

        {searchItems.length > 4 && (
          <div className="px-4 pb-3">
            <PageSearch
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
            />
          </div>
        )}

        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Pact filters">
          {filters.map((item) => {
            const count = item === 'All' ? countAll : counts[item]
            const selected = filter === item
            return (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                aria-pressed={selected}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold transition ${
                  selected
                    ? 'bg-[var(--navy)] text-white'
                    : item === 'Watching' && watchingHasNew
                      ? 'border border-[var(--navy)] bg-[var(--navy)]/10 text-[var(--navy)]'
                      : 'border border-[var(--line)] text-[var(--ink-soft)]'
                }`}
              >
                {item === 'Watching' && watchingHasNew && <span className={`size-[7px] rounded-full ${selected ? 'bg-white' : 'bg-[var(--navy)]'}`} aria-label="New moments" />}
                {item}
                {item === 'Chats'
                  ? count > 0 && <span className={`rounded-full px-1.5 text-[11.5px] ${selected ? 'bg-white/25' : 'bg-[#E5363B] text-white'}`}>{count}</span>
                  : query.isSuccess && <span className={selected ? 'opacity-75' : 'text-[var(--muted)]'}>{count}</span>}
              </button>
            )
          })}
        </nav>

        {filter === 'Chats' ? (
          <ChatsList />
        ) : (
        <>
        {query.isError && (
          <div className="flex flex-col items-start gap-3 px-6 py-8 text-[14px] text-[var(--muted)]">
            <p>We couldn&apos;t load your pacts.</p>
            <button
              type="button"
              onClick={() => query.refetch()}
              className="h-11 rounded-full border-[1.5px] border-[var(--navy)] px-5 font-semibold text-[var(--navy)]"
            >
              Try again
            </button>
          </div>
        )}

        {query.isLoading ? (
          <div className="flex flex-col gap-3.5 px-[10px] pt-2" aria-busy="true" aria-label="Loading pacts">
            {[0, 1].map((i) => (
              <div key={i} className="overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--card)]">
                <div className="pact-shimmer aspect-[16/10]" />
                <div className="flex items-center gap-3 p-3.5">
                  <div className="pact-shimmer h-4 flex-1 rounded-full" />
                  <div className="pact-shimmer h-11 w-28 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : nothingToShow && !query.isError && filter === 'Watching' ? (
          <div className="px-4 pt-2">
            <div className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] px-6 py-8 text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[var(--navy)]/10 text-[var(--navy)]">
                <Eye className="size-6" strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-[20px] font-extrabold tracking-[-0.02em]">Pacts you watch live here</h2>
              <p className="mt-2 text-[14px] leading-[1.5] text-[var(--muted)]">
                When you pay to watch a pact and the creator accepts you, it shows up here, and it stays at the top of your feed.
              </p>
              <Link href="/feed?paid=1" className="mt-5 inline-flex h-11 items-center rounded-full bg-[var(--navy)] px-6 text-[14px] font-extrabold text-white transition hover:bg-[var(--navy-hover)]">
                Browse the feed
              </Link>
            </div>
          </div>
        ) : nothingToShow && !query.isError ? (
          <div className="px-4 pt-2">
            <div className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] px-6 py-8 text-center">
              <span className="mx-auto flex justify-center">
                <CircleMark key={filter} size={72} animation="draw" />
              </span>
              {pacts.length === 0 && watchingAll.length === 0 ? (
                <>
                  <h2 className="mt-4 text-[22px] font-bold tracking-[-0.03em]">{TAGLINE}</h2>
                  <p className="mt-2 text-[14px] leading-[1.5] text-[var(--muted)]">A pact is one thing you&apos;ll do for a set number of days, with a photo each day to show for it.</p>
                  <Link href="/pacts/create" className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--navy)] px-6 text-[14px] font-bold text-white">
                    <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
                    Make your first pact
                  </Link>
                </>
              ) : (
                <>
                  <h2 className="mt-4 text-[20px] font-bold tracking-[-0.03em]">{filter === 'Ended' ? 'No ended pacts yet' : filter === 'Active' ? 'No active pacts right now' : 'Nothing here right now'}</h2>
                  <button type="button" onClick={() => setFilter('All')} className="mt-4 inline-flex h-11 items-center rounded-full border-[1.5px] border-[var(--navy)] px-6 text-[14px] font-bold text-[var(--navy)]">
                    Show all pacts
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 px-4 pt-2">
            {showWatching && filter === 'Watching' && visibleRequests.length > 0 && (
              <>
                <SectionLabel label="Requests" count={visibleRequests.length} />
                <div className="flex flex-col gap-2.5">
                  {visibleRequests.map((r) => (
                    <div key={requestId(r)} className="flex items-center gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--card)] py-3 pl-3.5 pr-3">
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
                              ? `Waiting for ${r.creator?.full_name || `@${r.creator?.username ?? 'the creator'}`} to confirm`
                              : `Not approved by ${r.creator?.full_name || `@${r.creator?.username ?? 'the creator'}`}`}
                          </span>
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => (r.status === 'pending' ? void cancelRequest(r) : dismissRequest(r))}
                        className="h-9 shrink-0 rounded-full border border-[var(--line)] px-3 text-[13px] font-semibold text-[var(--ink)]"
                      >
                        {r.status === 'pending' ? 'Cancel' : 'Dismiss'}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {showWatching && watchingLive.length > 0 && (
              <>
                <SectionLabel label={filter === 'Watching' ? 'Watching now' : 'Watching'} count={watchingLive.length} tone="navy" />
                {watchingLive.map((pact) => (
                  <div key={pact.id} className="-mx-4">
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
                  <div key={pact.id} className="cp-rise-in -mx-4" style={{ ['--i' as string]: Math.min(activeShown.indexOf(pact), 6) }}>
                    <FeedPactCard
                      pact={pact}
                      postedToday={postedToday}
                      onAddMoment={() => (STORIES_ENABLED && !storiesUnavailable ? setCapturePact(pact) : router.push(`/pacts/${pact.id}`))}
                    />
                  </div>
                )
              })}

            {showDares && dareRows.length > 0 && (
              <div className="flex flex-col border-b border-[var(--line)] pb-3">
                {dareRows.map((dare) => (
                  <DarePactCard key={dare.id} dare={dare} />
                ))}
              </div>
            )}

            {showDone && doneAll.length > 0 && <SectionLabel label="Ended" count={doneAll.length} muted note={`${doneAll.filter(isFinishedPact).length} finished`} />}
            {showDone &&
              doneAll.map((pact) => (
                <div key={pact.id} className="-mx-4">
                  <FeedPactCard pact={pact} />
                </div>
              ))}
            {pacts.length >= pactLimit && pactLimit < 100 && (
              <button
                type="button"
                onClick={() => setPactLimit((current) => (current === 30 ? 60 : 100))}
                disabled={query.isFetching}
                className="mx-auto flex h-11 items-center rounded-full border-[1.5px] border-[var(--navy)] px-5 text-[14px] font-semibold text-[var(--navy)] disabled:opacity-60"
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
        <StoryCaptureSheet isOpen onClose={() => setCapturePact(null)} pactId={Number(capturePact.id)} pactTitle={capturePact.title} notePrompt={dayNotePromptFor(capturePact)} metricUnit={metricUnit(capturePact?.title)} canJoin={Boolean(capturePact.can_join)} onJoin={joinCapturePact} />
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
