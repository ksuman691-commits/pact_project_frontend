'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Moon, Search, SlidersHorizontal, Plus, Sparkles, Users } from 'lucide-react'
import HeroStats from '@/components/HeroStats'
import PageHero from '@/components/PageHero'
import PausedNote from '@/components/app/PausedNote'
import { usePaused } from '@/lib/appStatus'
import CircleMark from '@/components/brand/CircleMark'
import { useCircles } from '@/hooks/useCircles'
import PendingCircleInvites from '@/components/PendingCircleInvites'
import { APP_REFRESH_EVENT } from '@/components/AppPullToRefresh'
import ConnectSimilarFolksModal from '@/components/ConnectSimilarFolksModal'
import OrbitCircleCard from '@/components/circles/OrbitCircleCard'
import { readCircleActivity } from '@/lib/circleActivity'
import { parseApiDate } from '@/lib/dareCountdown'
import { useRequireAuth } from '@/hooks/useRequireAuth'

const SORT_OPTIONS = ['Most active', 'Alphabetical (A-Z)', 'Member count'] as const
type Filter = 'all' | 'active' | 'quiet' | 'mine'


function matchesFilter(item: { circle: any; activity: ReturnType<typeof readCircleActivity> }, filter: Filter, viewerId: unknown) {
  if (filter === 'all') return true
  if (filter === 'active') return item.activity.known && item.activity.activeCount > 0
  if (filter === 'quiet') return item.activity.known && item.activity.activeCount === 0
  return viewerId != null && String(item.circle.owner_id) === String(viewerId)
}

export default function CirclesPage() {
  const [connectModalOpen, setConnectModalOpen] = useState(false)
  const circlesPaused = usePaused('circles')
  const { user, isInitialized } = useRequireAuth()
  const circlesQuery = useCircles(isInitialized && !!user)
  const [invitesKey, setInvitesKey] = useState(0)
  // Pending invites load on their own, so a pull to refresh reloads them too.
  useEffect(() => {
    const refresh = () => setInvitesKey((key) => key + 1)
    window.addEventListener(APP_REFRESH_EVENT, refresh)
    return () => window.removeEventListener(APP_REFRESH_EVENT, refresh)
  }, [])
  const circles = (circlesQuery.data || []) as any[]
  const isLoading = circlesQuery.isLoading
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]>('Most active')
  const [sortOpen, setSortOpen] = useState(false)
  const [membershipFilter, setMembershipFilter] = useState<Filter>('all')
  const viewerId = (user as any)?.id

  const withActivity = useMemo(
    () => circles.map((circle) => ({ circle, activity: readCircleActivity(circle, undefined, viewerId) })),
    [circles, viewerId],
  )

  const searchFiltered = useMemo(
    () => withActivity.filter(({ circle }) => (circle.name || '').toLowerCase().includes(search.toLowerCase())),
    [withActivity, search],
  )
  // The strip above already switches between all, active and quiet; this row only adds "yours".
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'mine', label: 'Started by you' },
  ]
  const filterCount = (filter: Filter) => searchFiltered.filter((item) => matchesFilter(item, filter, viewerId)).length

  const visible = useMemo(() => {
    const list = searchFiltered.filter((item) => matchesFilter(item, membershipFilter, viewerId))
    return [...list].sort((a, b) => {
      if (sort === 'Alphabetical (A-Z)') return (a.circle.name || '').localeCompare(b.circle.name || '')
      if (sort === 'Member count') return b.activity.totalMembers - a.activity.totalMembers
      // Most active: circles where people showed up first, then ones with live pacts,
      // then the most recent post, so a quiet circle with nothing going on sinks.
      const aActive = a.activity.known ? a.activity.activeCount : -1
      const bActive = b.activity.known ? b.activity.activeCount : -1
      const live = (c: any) => Number(c?.live_pact_count ?? 0)
      const last = (c: any) => parseApiDate(c?.last_post_at ?? null)?.getTime() ?? 0
      return bActive - aActive || live(b.circle) - live(a.circle) || last(b.circle) - last(a.circle) || b.activity.totalMembers - a.activity.totalMembers
    })
  }, [searchFiltered, membershipFilter, sort, viewerId])

  const allActivityKnown = withActivity.length > 0 && withActivity.every(({ activity }) => activity.known)
  const activeCircles = withActivity.filter(({ activity }) => activity.known && activity.activeCount > 0).length

  // Circles = active + quiet, so the three numbers always add up. They come from the same list as the cards below.
  const quietCircles = withActivity.filter(({ activity }) => activity.known && activity.activeCount === 0).length
  const glance: { label: string; hint?: string; value: number | null; filter: Filter }[] = [
    { label: circles.length === 1 ? 'Circle' : 'Circles', value: circles.length, filter: 'all' },
    { label: 'Showed up', hint: 'Someone posted in a circle pact this week', value: allActivityKnown ? activeCircles : null, filter: 'active' },
    { label: 'Quiet', hint: 'Nobody posted this week', value: allActivityKnown ? quietCircles : null, filter: 'quiet' },
  ]

  return (
    <main className="min-h-screen bg-[var(--paper)] pb-[120px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <PageHero
          tone="circle"
          title="Circles"
          tagline="Your people, keeping you honest"
          busy={circlesQuery.isFetching}
          action={circlesPaused ? undefined : { label: 'New circle', href: '/circles/create', icon: <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" /> }}
          line={!circlesQuery.isSuccess || !allActivityKnown ? 'Loading your circles…' : activeCircles > 0 ? <><b>{activeCircles} {activeCircles === 1 ? 'circle is' : 'circles are'} moving</b> this week.</> : circles.length > 0 ? 'Quiet week in your circles. Open one to nudge your people.' : 'Start a circle with the people who keep you honest.'}
        >
          <HeroStats
            tone="circle"
            label="Your circles at a glance"
            ready={circlesQuery.isSuccess}
            stats={glance.map((stat, i) => ({
              key: stat.filter,
              label: stat.label,
              hint: stat.hint,
              value: circlesQuery.isSuccess ? stat.value : null,
              sub: i === 0 ? 'You belong to' : i === 1 ? 'In circle pacts' : 'Need a nudge',
              icon: i === 0 ? <Users className="size-4 text-[var(--circles-deep)]" strokeWidth={2.4} aria-hidden="true" /> : i === 1 ? <Sparkles className="size-4 text-white" strokeWidth={2.4} aria-hidden="true" /> : <Moon className="size-4 text-[var(--ink)]" strokeWidth={2.4} aria-hidden="true" />,
              iconBg: i === 0 ? '#FFFFFF' : i === 1 ? '#22C55E' : '#FFD23F',
              // "All" is the chip's job below; a tile only lights up when it's the filter on.
              selected: stat.filter !== 'all' && membershipFilter === stat.filter,
              onSelect: () => setMembershipFilter(stat.filter),
            }))}
          />
          {circlesPaused && <PausedNote text={circlesPaused} className="mt-3" />}
        </PageHero>

        <div className="mt-3">
          <PendingCircleInvites key={invitesKey} />
        </div>

        <div className="flex items-center gap-2 px-4 pt-1">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-4 text-[14px] text-[var(--muted)]">
            <Search className="h-4 w-4 shrink-0" strokeWidth={1.7} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name"
              aria-label="Search circles"
              className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--ink)] outline-none placeholder:text-[var(--muted)]"
            />
          </label>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setSortOpen((v) => !v)}
              aria-label="Sort circles"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--ink-soft)]"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.7} />
            </button>
            {sortOpen && (
              <div className="absolute right-0 top-12 z-10 w-48 rounded-[10px] border border-[var(--line)] bg-[var(--card)] py-1.5 shadow-[0_14px_28px_-16px_rgba(60,45,20,0.3)]">
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setSort(option)
                      setSortOpen(false)
                    }}
                    className={`block w-full px-3.5 py-2.5 text-left text-[14px] ${sort === option ? 'font-semibold text-[var(--navy)]' : 'text-[var(--ink-soft)]'}`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Circle membership filters">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMembershipFilter(item.id)}
              aria-pressed={membershipFilter === item.id}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold transition ${
                membershipFilter === item.id ? 'bg-[var(--ink)] text-[var(--card)]' : 'border border-[var(--line)] text-[var(--ink-soft)]'
              }`}
            >
              {item.label}
              <span className={membershipFilter === item.id ? 'opacity-75' : 'text-[var(--muted)]'}>{filterCount(item.id)}</span>
            </button>
          ))}
        </nav>

        <section className="px-4 pt-4" aria-label="Your circles">
          {isLoading ? (
            <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading circles">
              {[0, 1, 2].map((i) => (
                <div key={i} className="pact-shimmer h-[132px] rounded-[22px]" />
              ))}
            </div>
          ) : circlesQuery.isError ? (
            <div className="flex flex-col items-start gap-3 text-[14px] text-[var(--muted)]">
              <p>We couldn&apos;t load your circles.</p>
              <button
                type="button"
                onClick={() => circlesQuery.refetch()}
                className="h-11 rounded-full border-[1.5px] border-[var(--navy)] px-5 font-semibold text-[var(--navy)]"
              >
                Try again
              </button>
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] px-6 py-8 text-center">
              <span className="mx-auto flex justify-center">
                <CircleMark key={membershipFilter} size={72} animation="draw" />
              </span>
              {circles.length === 0 ? (
                <>
                  <h2 className="mt-4 text-[22px] font-bold tracking-[-0.03em]">Better with people watching</h2>
                  <p className="mt-2 text-[14px] leading-[1.5] text-[var(--muted)]">A circle is a small group that sees each other&apos;s check-ins. Start one with friends, or find people working on the same thing.</p>
                  <Link href="/circles/create" className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--navy)] px-6 text-[14px] font-bold text-white">
                    <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
                    Start a circle
                  </Link>
                  <button type="button" onClick={() => setConnectModalOpen(true)} className="mt-3 block w-full text-[14px] font-bold text-[var(--navy)] underline underline-offset-4">
                    Find people instead
                  </button>
                </>
              ) : (
                <>
                  <h2 className="mt-4 text-[20px] font-bold tracking-[-0.03em]">No circles match that</h2>
                  <button type="button" onClick={() => { setSearch(''); setMembershipFilter('all') }} className="mt-4 inline-flex h-11 items-center rounded-full border-[1.5px] border-[var(--navy)] px-6 text-[14px] font-bold text-[var(--navy)]">
                    Show all circles
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {visible.map(({ circle, activity }, index) => (
                <OrbitCircleCard key={circle.id} circle={circle} activity={activity} index={index} />
              ))}
              {/* A quiet way out for anyone who wants more people, kept off the top of the page. */}
              <button type="button" onClick={() => setConnectModalOpen(true)} className="mt-1 flex min-h-[56px] items-center gap-3 rounded-[18px] border border-dashed border-[var(--line)] px-4 text-left">
                <Users className="h-5 w-5 shrink-0 text-[var(--navy)]" strokeWidth={2} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-bold">Looking for more people?</span>
                  <span className="block text-[12.5px] text-[var(--muted)]">Find people working on the same thing</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </div>
      <ConnectSimilarFolksModal isOpen={connectModalOpen} onClose={() => setConnectModalOpen(false)} />
    </main>
  )
}
