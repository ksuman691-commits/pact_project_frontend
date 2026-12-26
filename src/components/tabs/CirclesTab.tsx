'use client'

import Link from 'next/link'
import EmptyTicket from '@/components/ui/EmptyTicket'
import { useEffect, useMemo, useState } from 'react'
import { Moon, SlidersHorizontal, Plus, Sparkles, Users } from 'lucide-react'
import TabTop, { tabCell } from '@/components/TabTop'
import PausedNote from '@/components/app/PausedNote'
import { usePaused } from '@/lib/appStatus'
import Sheet, { SheetChoices, SheetTitle } from '@/components/ui/Sheet'
import CircleMark from '@/components/brand/CircleMark'
import { useCircles } from '@/hooks/useCircles'
import PendingCircleInvites from '@/components/PendingCircleInvites'
import { APP_REFRESH_EVENT } from '@/components/AppPullToRefresh'
import FindYourPeopleCard from '@/components/circles/FindYourPeopleCard'
import PageSearch, { type PageSearchItem } from '@/components/search/PageSearch'
import { SearchThumb } from '@/components/search/SearchParts'
import { circleInitials } from '@/lib/circleInitials'
import { useRouter } from 'next/navigation'
import FindYourPeopleSheet from '@/components/circles/FindYourPeopleSheet'
import OrbitCircleCard from '@/components/circles/OrbitCircleCard'
import { readCircleActivity } from '@/lib/circleActivity'
import { parseApiDate } from '@/lib/dareCountdown'
import { useRequireAuth } from '@/hooks/useRequireAuth'

const SORT_OPTIONS = [
  { id: 'active', label: 'Most active' },
  { id: 'name', label: 'A to Z' },
  { id: 'members', label: 'Most members' },
] as const
type Filter = 'all' | 'active' | 'quiet' | 'mine'


function matchesFilter(item: { circle: any; activity: ReturnType<typeof readCircleActivity> }, filter: Filter, viewerId: unknown) {
  if (filter === 'all') return true
  if (filter === 'active') return item.activity.known && item.activity.activeCount > 0
  if (filter === 'quiet') return item.activity.known && item.activity.activeCount === 0
  return viewerId != null && String(item.circle.owner_id) === String(viewerId)
}

export default function CirclesTab() {
  const router = useRouter()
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
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]['id']>('active')
  const [sortOpen, setSortOpen] = useState(false)
  const [membershipFilter, setMembershipFilter] = useState<Filter>('all')
  const viewerId = (user as any)?.id

  const withActivity = useMemo(
    () => circles.map((circle) => ({ circle, activity: readCircleActivity(circle, undefined, viewerId) })),
    [circles, viewerId],
  )

  // The boxes above switch between all, active and quiet; the one button only adds "yours", when
  // that isn't simply all of them.
  const mineCount = withActivity.filter((item) => matchesFilter(item, 'mine', viewerId)).length
  const showMine = membershipFilter === 'mine' || (mineCount > 0 && mineCount < circles.length)

  const visible = useMemo(() => {
    const list = withActivity.filter((item) => matchesFilter(item, membershipFilter, viewerId))
    return [...list].sort((a, b) => {
      if (sort === 'name') return (a.circle.name || '').localeCompare(b.circle.name || '')
      if (sort === 'members') return b.activity.totalMembers - a.activity.totalMembers
      // Most active: circles where people showed up first, then ones with live pacts,
      // then the most recent post, so a quiet circle with nothing going on sinks.
      const aActive = a.activity.known ? a.activity.activeCount : -1
      const bActive = b.activity.known ? b.activity.activeCount : -1
      const live = (c: any) => Number(c?.live_pact_count ?? 0)
      const last = (c: any) => parseApiDate(c?.last_post_at ?? null)?.getTime() ?? 0
      return bActive - aActive || live(b.circle) - live(a.circle) || last(b.circle) - last(a.circle) || b.activity.totalMembers - a.activity.totalMembers
    })
  }, [withActivity, membershipFilter, sort, viewerId])

  const searchItems: PageSearchItem[] = circles.map((circle) => {
    const n = Number(circle.member_count ?? 0)
    return {
      id: circle.id,
      title: String(circle.name || ''),
      sub: n === 1 ? '1 member' : `${n} members`,
      href: `/circles/${circle.id}`,
      lead: <SearchThumb round tone="circle" url={circle.photo_url} text={circle.icon_emoji || circleInitials(circle.name)} />,
    }
  })

  const allActivityKnown = circlesQuery.isSuccess && withActivity.every(({ activity }) => activity.known)
  const activeCircles = withActivity.filter(({ activity }) => activity.known && activity.activeCount > 0).length

  // Circles = active + quiet, so the three numbers always add up. They come from the same list as the cards below.
  const quietCircles = withActivity.filter(({ activity }) => activity.known && activity.activeCount === 0).length
  const glance: { label: string; hint?: string; value: number | null; filter: Filter }[] = [
    { label: circles.length === 1 ? 'Circle' : 'Circles', value: circles.length, filter: 'all' },
    { label: 'Showed up', hint: 'Someone posted in a circle pact this week', value: allActivityKnown ? activeCircles : null, filter: 'active' },
    { label: 'Quiet', hint: 'Nobody posted this week', value: allActivityKnown ? quietCircles : null, filter: 'quiet' },
  ]

  return (
    <main className="cp-tight min-h-screen pb-[100px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <TabTop
          tone="circle"
          title="Circles"
          label="Your circles at a glance"
          busy={circlesQuery.isFetching}
          ready={circlesQuery.isSuccess}
          action={circlesPaused ? undefined : { label: 'New circle', href: '/circles/create', icon: <Plus strokeWidth={3} aria-hidden="true" /> }}
          line={!circlesQuery.isSuccess || !allActivityKnown ? (circlesQuery.isError ? 'Couldn\'t load your circles' : 'Loading your circles…') : activeCircles > 0 ? <><b>{activeCircles} {activeCircles === 1 ? 'circle is' : 'circles are'} moving</b> this week</> : circles.length > 0 ? 'Quiet week. Nudge your people.' : 'People who keep you honest'}
          stats={glance.map((stat, i) => ({
            key: stat.filter,
            label: stat.label,
            hint: stat.hint,
            value: circlesQuery.isSuccess ? stat.value : null,
            icon: i === 0 ? <Users className="text-white" strokeWidth={2.8} aria-hidden="true" /> : i === 1 ? <Sparkles className="text-white" strokeWidth={2.8} aria-hidden="true" /> : <Moon className="text-[var(--ink)]" strokeWidth={2.8} aria-hidden="true" />,
            iconBg: i === 0 ? 'var(--circles)' : i === 1 ? '#22C55E' : '#FFD23F',
            // The first box is "all", the usual state, so only the other two light up.
            selected: stat.filter !== 'all' && membershipFilter === stat.filter,
            onSelect: () => setMembershipFilter((current) => (current === stat.filter ? 'all' : stat.filter)),
          }))}
        />
        {circlesPaused && <PausedNote text={circlesPaused} className="m-3" />}

        <PageSearch
          flat
          tone="circle"
          label="Search your circles"
          placeholder="Search your circles"
          storageKey="cp:my-circle-search-recent"
          items={searchItems}
          suggested={{ title: 'Your circles', items: searchItems.slice(0, 5) }}
          empty={(q) => ({
            title: `You're in no circle called “${q}”`,
            body: 'Start it, or find one that is open to join.',
            primary: circlesPaused ? undefined : { label: 'Start a circle', run: () => router.push('/circles/create') },
            everywhere: { label: 'Search open circles', kind: 'circles' },
          })}
          trailing={
            <>
              {showMine && (
                <button type="button" onClick={() => setMembershipFilter(membershipFilter === 'mine' ? 'all' : 'mine')} aria-pressed={membershipFilter === 'mine'} aria-label={`Started by you, ${mineCount}`} className={tabCell(membershipFilter === 'mine')}>
                  Yours <span className="opacity-65">{mineCount}</span>
                </button>
              )}
              <button type="button" onClick={() => setSortOpen(true)} aria-label="Sort circles" className={`${tabCell()} w-11 !px-0`}>
                <SlidersHorizontal className="size-[18px]" strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          }
        />
        <Sheet open={sortOpen} onClose={() => setSortOpen(false)} label="Sort circles">
          <SheetTitle>Sort circles</SheetTitle>
          <SheetChoices
            label="Sort circles"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(next) => {
              setSort(next)
              setSortOpen(false)
            }}
          />
        </Sheet>

        <PendingCircleInvites key={invitesKey} />

        <section className="!m-0" aria-label="Your circles">
          {isLoading ? (
            <div className="divide-y divide-[var(--ink)] border-b border-[var(--ink)]" aria-busy="true" aria-label="Loading circles">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="pact-shimmer h-[86px]" />
              ))}
            </div>
          ) : circlesQuery.isError ? (
            <EmptyTicket className="m-3" tone="over" title="Couldn't load your circles" body="They're safe. Check your internet and try again.">
              <button type="button" onClick={() => circlesQuery.refetch()} className="h-12 rounded-full bg-[var(--navy)] px-6 text-[15px] font-extrabold text-white">
                Try again
              </button>
            </EmptyTicket>
          ) : visible.length === 0 ? (
            circles.length === 0 ? (
              <EmptyTicket className="m-3" tone="circle" animateKey={membershipFilter} title="Better with people watching" body="A circle is a small group that sees each other's check-ins. Start one with friends, or find people working on the same thing.">
                <Link href="/circles/create" className="flex h-12 items-center gap-2 rounded-full bg-[var(--navy)] px-6 text-[15px] font-extrabold text-white">
                  <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
                  Start a circle
                </Link>
                <button type="button" onClick={() => setConnectModalOpen(true)} className="h-11 px-4 text-[14.5px] font-bold text-[var(--navy)] underline underline-offset-4">
                  Or join an open circle
                </button>
              </EmptyTicket>
            ) : (
              <EmptyTicket className="m-3" tone="circle" animateKey={membershipFilter} title="No circles here">
                <button type="button" onClick={() => setMembershipFilter('all')} className="h-12 rounded-full border-[1.5px] border-[var(--ink)] px-6 text-[15px] font-bold">
                  Show all circles
                </button>
              </EmptyTicket>
            )
          ) : (
            <div>
              {visible.map(({ circle, activity }, index) => (
                <OrbitCircleCard key={circle.id} circle={circle} activity={activity} index={index} />
              ))}
              {/* Open circles to join: the launch circles first, then circles with people you know. */}
              <FindYourPeopleCard onOpen={() => setConnectModalOpen(true)} />
            </div>
          )}
        </section>
      </div>
      <FindYourPeopleSheet open={connectModalOpen} onClose={() => setConnectModalOpen(false)} />
    </main>
  )
}
