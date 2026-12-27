'use client'

import Link from 'next/link'
import Columns from '@/components/tabs/Columns'
import EmptyTicket from '@/components/ui/EmptyTicket'
import { useEffect, useMemo, useState } from 'react'
import { SlidersHorizontal, Plus } from 'lucide-react'
import TabTop, { tabTool, type TabOption } from '@/components/TabTop'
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

  // "Yours" is a tab only when that isn't simply all of them.
  const mineCount = withActivity.filter((item) => matchesFilter(item, 'mine', viewerId)).length
  const showMine = membershipFilter === 'mine' || (mineCount > 0 && mineCount < circles.length)

  const sorted = useMemo(() => {
    return [...withActivity].sort((a, b) => {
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
  }, [withActivity, sort])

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

  // All = showed up + quiet, so the numbers always add up. They come from the same list as the cards below.
  const quietCircles = withActivity.filter(({ activity }) => activity.known && activity.activeCount === 0).length
  const known = (n: number) => (allActivityKnown ? n : null)
  const tabs: TabOption[] = [
    { key: 'all' as Filter, label: 'All', hint: 'Every circle you belong to', count: circlesQuery.isSuccess ? circles.length : null },
    { key: 'active' as Filter, label: 'Showed up', hint: 'Someone posted in a circle pact this week', count: known(activeCircles) },
    { key: 'quiet' as Filter, label: 'Quiet', hint: 'Nobody posted this week', count: known(quietCircles) },
    ...(showMine ? [{ key: 'mine' as Filter, label: 'Yours', hint: 'Started by you', count: mineCount }] : []),
  ].map((tab) => ({ ...tab, selected: membershipFilter === tab.key, onSelect: () => setMembershipFilter(tab.key) }))

  // One of the lists. `brief` is a neighbour waiting to be swiped to: only enough of it to fill the screen.
  const column = (filter: Filter, brief: boolean) => {
    const matching = sorted.filter((item) => matchesFilter(item, filter, viewerId))
    const visible = brief ? matching.slice(0, 12) : matching
    return isLoading ? (
      <div className="divide-y divide-[var(--edge)] border-b border-[var(--edge)]" aria-busy="true" aria-label="Loading circles">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="pact-shimmer h-[86px]" />
        ))}
      </div>
    ) : circlesQuery.isError ? (
      <EmptyTicket className="m-3" tone="over" title="Couldn't load your circles" body="They're safe. Check your internet and try again.">
        <button type="button" onClick={() => circlesQuery.refetch()} className="h-12 rounded-full bg-[var(--navy)] px-6 text-[13.5px] font-extrabold text-white">
          Try again
        </button>
      </EmptyTicket>
    ) : visible.length === 0 ? (
      circles.length === 0 ? (
        <EmptyTicket className="m-3" tone="circle" animateKey={filter} title="Better with people watching" body="A circle is a small group that sees each other's check-ins. Start one with friends, or find people working on the same thing.">
          <Link href="/circles/create" className="flex h-12 items-center gap-2 rounded-full bg-[var(--navy)] px-6 text-[13.5px] font-extrabold text-white">
            <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
            Start a circle
          </Link>
          <button type="button" onClick={() => setConnectModalOpen(true)} className="h-11 px-4 text-[13px] font-bold text-[var(--navy)] underline underline-offset-4">
            Or join an open circle
          </button>
        </EmptyTicket>
      ) : (
        <EmptyTicket className="m-3" tone="circle" animateKey={filter} title="No circles here">
          <button type="button" onClick={() => setMembershipFilter('all')} className="h-12 rounded-full border border-[var(--edge-btn)] px-6 text-[13.5px] font-bold">
            Show all circles
          </button>
        </EmptyTicket>
      )
    ) : (
      <div>
        {visible.map(({ circle, activity }) => (
          <OrbitCircleCard key={circle.id} circle={circle} activity={activity} />
        ))}
        {/* Open circles to join: the launch circles first, then circles with people you know. */}
        <FindYourPeopleCard onOpen={() => setConnectModalOpen(true)} />
      </div>
    )
  }

  return (
    <main className="cp-tight min-h-screen pb-[100px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <TabTop
          tone="circle"
          title="Circles"
          label="Which circles to show"
          busy={isLoading}
          action={circlesPaused ? undefined : { label: 'New circle', href: '/circles/create', icon: <Plus strokeWidth={3} aria-hidden="true" /> }}
          line={!circlesQuery.isSuccess || !allActivityKnown ? (circlesQuery.isError ? 'Couldn\'t load your circles' : 'Loading your circles…') : activeCircles > 0 ? <><b>{activeCircles} {activeCircles === 1 ? 'circle is' : 'circles are'} moving</b> this week</> : circles.length > 0 ? 'Quiet week. Nudge your people.' : 'People who keep you honest'}
          tabs={tabs}
          tools={
            <>
              <PageSearch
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
              />
              <button type="button" onClick={() => setSortOpen(true)} aria-label="Sort circles" className={tabTool}>
                <SlidersHorizontal strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          }
        />
        {circlesPaused && <PausedNote text={circlesPaused} className="m-3" />}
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
          <Columns keys={circles.length === 0 ? [membershipFilter] : tabs.map((tab) => tab.key as Filter)} current={membershipFilter} onChange={setMembershipFilter} render={column} />
        </section>
      </div>
      <FindYourPeopleSheet open={connectModalOpen} onClose={() => setConnectModalOpen(false)} />
    </main>
  )
}
