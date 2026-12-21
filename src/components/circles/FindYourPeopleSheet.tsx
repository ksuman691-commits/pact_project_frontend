'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Check, ChevronRight, Plus, Search, Sparkles, X } from 'lucide-react'
import toast from 'react-hot-toast'
import BodyPortal from '@/components/BodyPortal'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import { useDiscoverCircles } from '@/hooks/useDiscoverCircles'
import { circleInitials } from '@/lib/circleInitials'
import { circleService, type DiscoverCircle } from '@/services/api'

const RED = '#E5363B'
const RED_DEEP = '#C42B30'
const RED_TINT = '#FDECEC'
const INK = '#17181D'
const MUTED = '#5A5C63'
const LINE = '#E7DFD0'
/** A hairline a shade deeper than the red, so the curves read crisply. */
const RED_EDGE = '#B3242A'

const firstName = (name: string) => String(name || '').trim().split(/\s+/)[0] || 'Someone'

function Faces({ people, size = 24 }: { people: { user_id: number; name: string; avatar_url?: string | null }[]; size?: number }) {
  if (people.length === 0) return null
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      {people.slice(0, 4).map((person, index) => (
        <span
          key={person.user_id}
          className="flex items-center justify-center overflow-hidden rounded-full border-2 border-white font-extrabold text-white"
          style={{ width: size, height: size, marginLeft: index === 0 ? 0 : -8, background: '#8C6F63', fontSize: Math.round(size * 0.42), zIndex: 5 - index }}
        >
          {person.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={person.avatar_url} alt="" className="size-full object-cover" />
          ) : (
            String(person.name || '?').charAt(0).toUpperCase()
          )}
        </span>
      ))}
    </span>
  )
}

/** Why this circle is worth a look, in one line: people you know, then this week, then size. */
function socialLine(circle: DiscoverCircle): { text: React.ReactNode; warm: boolean } {
  const known = circle.people_you_know || []
  if (circle.people_you_know_count > 0 && known.length > 0) {
    const others = circle.people_you_know_count - 1
    return {
      warm: true,
      text: (
        <>
          <b>{firstName(known[0].name)}</b>
          {others > 0 ? ` and ${others} ${others === 1 ? 'other' : 'others'} you follow are here` : ' is here'}
        </>
      ),
    }
  }
  const members = `${circle.member_count} ${circle.member_count === 1 ? 'member' : 'members'}`
  if (circle.active_this_week > 0) return { warm: false, text: `${members} · ${circle.active_this_week} showed up this week` }
  return { warm: false, text: members }
}

function CircleTile({ circle }: { circle: DiscoverCircle }) {
  return (
    <span
      className={`relative flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full font-extrabold ${circle.icon_emoji && !circle.photo_url ? 'text-[26px]' : 'text-[17px]'}`}
      style={{ background: RED_TINT, color: RED_DEEP, boxShadow: `0 0 0 2px #FFFFFF, 0 0 0 3.5px ${circle.is_official ? RED : '#F3C9CA'}` }}
      aria-hidden="true"
    >
      {circle.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={circle.photo_url} alt="" className="size-full object-cover" />
      ) : (
        circle.icon_emoji || circleInitials(circle.name)
      )}
    </span>
  )
}

function CircleRow({ circle, joined, joining, showBadge, onJoin, onOpen }: { circle: DiscoverCircle; joined: boolean; joining: boolean; showBadge: boolean; onJoin: () => void; onOpen: () => void }) {
  const line = socialLine(circle)
  const faces = circle.people_you_know_count > 0 ? circle.people_you_know : circle.members_preview || []
  return (
    // The whole card opens the circle: the name's button stretches over the card (after:inset-0),
    // and Join / Open sit above it. Tapping the members line used to do nothing.
    <li className="relative rounded-[22px] border bg-white p-3.5 transition active:scale-[0.99] has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-[#E5363B]" style={{ borderColor: circle.is_official ? '#F5C6C8' : LINE }}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-3 text-left outline-none after:absolute after:inset-0 after:rounded-[22px] after:content-['']" aria-label={`Open ${circle.name}`}>
          <CircleTile circle={circle} />
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="truncate text-[16px] font-extrabold tracking-[-0.02em]" style={{ color: INK }}>{circle.name}</span>
              {circle.is_official && showBadge && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[2px] text-[10.5px] font-extrabold uppercase tracking-[0.06em]" style={{ background: RED, color: '#FFFFFF' }}>
                  <Sparkles className="size-3" strokeWidth={2.6} aria-hidden="true" />
                  CirclePact
                </span>
              )}
            </span>
            {circle.description && (
              <span className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug" style={{ color: MUTED }}>{circle.description}</span>
            )}
          </span>
        </button>
        {joined ? (
          <button type="button" onClick={onOpen} className="relative z-[1] inline-flex h-10 shrink-0 items-center gap-1 rounded-full border-[1.5px] bg-white px-3.5 text-[13.5px] font-extrabold" style={{ borderColor: '#16A34A', color: '#15803D' }}>
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            Open
          </button>
        ) : (
          <button
            type="button"
            onClick={onJoin}
            disabled={joining}
            className="relative z-[1] h-10 shrink-0 rounded-full px-4 text-[13.5px] font-extrabold text-white shadow-[0_4px_12px_rgba(229,54,59,0.28)] transition active:scale-95 disabled:opacity-60"
            style={{ background: RED }}
          >
            {joining ? 'Joining…' : 'Join'}
          </button>
        )}
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t pt-2.5" style={{ borderColor: '#F1EBDF' }}>
        <Faces people={faces} />
        <span className="min-w-0 truncate text-[12.5px] font-semibold" style={{ color: line.warm ? RED_DEEP : MUTED }}>{line.text}</span>
      </div>
    </li>
  )
}

function SkeletonRow() {
  return (
    <li className="rounded-[22px] border bg-white p-3.5" style={{ borderColor: LINE }} aria-hidden="true">
      <div className="flex items-start gap-3">
        <span className="pact-shimmer size-[52px] shrink-0 rounded-full" />
        <span className="flex-1">
          <span className="pact-shimmer block h-4 w-2/5 rounded-full" />
          <span className="pact-shimmer mt-2 block h-3 w-4/5 rounded-full" />
        </span>
        <span className="pact-shimmer h-10 w-16 rounded-full" />
      </div>
    </li>
  )
}

/**
 * "Find your people": open circles anyone can join, from the Circles tab. Circles run by
 * CirclePact (the launch circles) lead, then circles with people you follow, then the most
 * active. One tap joins; the next step is the circle itself.
 */
export default function FindYourPeopleSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useBackToClose(open, onClose)
  const router = useRouter()
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [joined, setJoined] = useState<Set<number>>(() => new Set())
  const [joining, setJoining] = useState<number | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const discover = useDiscoverCircles(debounced, open)
  const circles = discover.data || []
  const official = circles.filter((circle) => circle.is_official)
  const others = circles.filter((circle) => !circle.is_official)
  const searching = debounced.trim().length > 0

  // Closing the sheet takes its history step back a tick later, and that Back cancelled a
  // push made in the same tap, so tapping a circle seemed to do nothing. Wait for it first.
  const openCircle = (id: number) => {
    closeThenNavigate(onClose, () => router.push(`/circles/${id}`))
  }

  const join = async (circle: DiscoverCircle) => {
    if (joining) return
    setJoining(circle.id)
    try {
      await circleService.join(circle.id)
      setJoined((previous) => new Set(previous).add(circle.id))
      toast.success(`You're in ${circle.name}`)
      void queryClient.invalidateQueries({ queryKey: ['circles'] })
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Couldn't join. Try again.")
    } finally {
      setJoining(null)
    }
  }

  if (!open) return null

  // Under the "Run by CirclePact" heading the badge would only repeat it; search results keep it.
  const rows = (list: DiscoverCircle[]) => (
    <ul className="flex flex-col gap-2.5">
      {list.map((circle) => (
        <CircleRow
          key={circle.id}
          circle={circle}
          joined={joined.has(circle.id) || circle.is_member}
          joining={joining === circle.id}
          showBadge={searching}
          onJoin={() => void join(circle)}
          onOpen={() => openCircle(circle.id)}
        />
      ))}
    </ul>
  )

  return (
    <BodyPortal>
      <div role="dialog" aria-modal="true" aria-label="Find your people" className="fixed inset-0 z-[90] flex items-end justify-center">
        <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0" style={{ background: 'rgba(15,16,20,0.55)' }} />
        <div
          className="cp-sheet-rise relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-b-0"
          style={{ background: '#F6F1E7', borderColor: RED_EDGE, boxShadow: '0 0 0 1px rgba(244,167,169,0.55), 0 -10px 30px rgba(15,16,20,0.25)' }}
        >
          {/* Solid red top, in the Circles colour, edged by a thin deeper-red line round the curves. */}
          <header className="relative shrink-0 overflow-hidden px-5 pb-5 pt-5 text-white" style={{ background: RED }}>
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[27px] font-extrabold leading-[1.05] tracking-[-0.035em] text-white">Find your people</h2>
                <p className="mt-1.5 max-w-[290px] text-[14px] font-semibold leading-snug text-white">
                  Open circles anyone can join. Pick one, post your first moment, and the circle keeps you going.
                </p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
                <X className="size-5" strokeWidth={2.4} />
              </button>
            </div>
            <label className="relative mt-4 flex h-12 items-center gap-2 rounded-full bg-white px-4 shadow-[0_6px_18px_rgba(120,16,20,0.25)]">
              <Search className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search open circles"
                aria-label="Search open circles"
                className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#8A8C93]"
                style={{ color: INK }}
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="shrink-0" style={{ color: MUTED }}>
                  <X className="size-4" />
                </button>
              )}
            </label>
          </header>

          <div className="flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
            {discover.isLoading ? (
              <ul className="flex flex-col gap-2.5">
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </ul>
            ) : discover.isError ? (
              <div className="rounded-[22px] border bg-white p-5 text-center" style={{ borderColor: LINE }}>
                <p className="text-[15px] font-bold" style={{ color: INK }}>Couldn&apos;t load circles</p>
                <button type="button" onClick={() => void discover.refetch()} className="mt-3 h-10 rounded-full px-5 text-[14px] font-extrabold text-white" style={{ background: RED }}>
                  Try again
                </button>
              </div>
            ) : circles.length === 0 ? (
              <div className="rounded-[22px] border bg-white p-5 text-center" style={{ borderColor: LINE }}>
                <p className="text-[16px] font-extrabold" style={{ color: INK }}>{searching ? `No open circles for “${debounced.trim()}”` : 'No open circles to join yet'}</p>
                <p className="mt-1 text-[14px]" style={{ color: MUTED }}>Start one and invite your people. Open circles show up here for everyone.</p>
              </div>
            ) : searching ? (
              rows(circles)
            ) : (
              <div className="flex flex-col gap-5">
                {official.length > 0 && (
                  <section>
                    <h3 className="mb-2 flex items-center gap-1.5 px-1 text-[12px] font-extrabold uppercase tracking-[0.08em]" style={{ color: RED_DEEP }}>
                      <Sparkles className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
                      Run by CirclePact
                    </h3>
                    {rows(official)}
                  </section>
                )}
                {others.length > 0 && (
                  <section>
                    <h3 className="mb-2 px-1 text-[12px] font-extrabold uppercase tracking-[0.08em]" style={{ color: MUTED }}>
                      {official.length > 0 ? 'More open circles' : 'Open circles'}
                    </h3>
                    {rows(others)}
                  </section>
                )}
              </div>
            )}

            <Link
              href="/circles/create"
              onClick={onClose}
              className="mt-5 flex items-center gap-3 rounded-[22px] border border-dashed bg-white/60 px-4 py-3.5"
              style={{ borderColor: '#E9B9BB' }}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full" style={{ background: RED_TINT, color: RED_DEEP }} aria-hidden="true">
                <Plus className="size-5" strokeWidth={2.6} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold" style={{ color: INK }}>Don&apos;t see yours?</span>
                <span className="block text-[13px]" style={{ color: MUTED }}>Start a circle and bring your people</span>
              </span>
              <ChevronRight className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}
