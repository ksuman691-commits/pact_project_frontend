'use client'

import { getInitials } from '@/components/Avatar'
import { MarkTicker } from '@/components/brand/CircleMark'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpLeft, Check, Clock3, Plus, Search, Sparkles, X } from 'lucide-react'
import toast from 'react-hot-toast'
import BodyPortal from '@/components/BodyPortal'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import CircleIdeas from '@/components/circles/CircleIdeas'
import { useCircles } from '@/hooks/useCircles'
import { discoverKey, useDiscoverCircles } from '@/hooks/useDiscoverCircles'
import { usePaused } from '@/lib/appStatus'
import { circleIdeas, matchCircleIdeas, sameCircleName, type CircleIdea } from '@/lib/circleIdeas'
import { circleInitials } from '@/lib/circleInitials'
import { circleService, type DiscoverCircle } from '@/services/api'

/** Circles: butter, with ink on it. */
const BUTTER = 'var(--circles)'
const INK_BUTTON = 'var(--navy)'
const WARM = '#243B70'
const TINT = '#F6F7FA'
const INK = '#20232B'
const MUTED = '#5F6572'
const LINE = '#ECEEF2'
/** A thin white line round the sheet's curved top, crisp against the dimmed page. Gold would be '#C9D3EA'. */
const EDGE = '#FFFFFF'

const firstName = (name: string) => String(name || '').trim().split(/\s+/)[0] || 'Someone'

function Faces({ people, size = 24 }: { people: { user_id: number; name: string; avatar_url?: string | null; on_fire?: boolean | null }[]; size?: number }) {
  if (people.length === 0) return null
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      {people.slice(0, 4).map((person, index) => (
        <span
          key={person.user_id}
          className="flex items-center justify-center overflow-hidden rounded-full border-2 border-white font-semibold text-[var(--navy)]"
          style={{ width: size, height: size, marginLeft: index === 0 ? 0 : -8, background: 'var(--pacts-bg)', fontSize: Math.round(size * 0.42), zIndex: 5 - index }}
        >
          {person.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={person.avatar_url} alt="" className="size-full object-cover" />
          ) : (
            getInitials(person.name)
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
      className={`relative flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full font-extrabold ${circle.icon_emoji && !circle.photo_url ? 'text-[22px]' : 'text-[15px]'}`}
      style={{ background: TINT, color: WARM, boxShadow: `0 0 0 2px #FFFFFF, 0 0 0 2.75px ${circle.is_official ? INK_BUTTON : '#F2DFA3'}` }}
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

/** The part of a name that matches the search, in bold red: "Getting <b>fit</b>ter". */
function Highlight({ text, term }: { text: string; term: string }) {
  const t = term.trim()
  const at = t ? text.toLowerCase().indexOf(t.toLowerCase()) : -1
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[4px] bg-[var(--circles)] px-0.5 text-[var(--ink)]">{text.slice(at, at + t.length)}</mark>
      {text.slice(at + t.length)}
    </>
  )
}

function CircleRow({ circle, joined, joining, showBadge, term = '', onJoin, onOpen }: { circle: DiscoverCircle; joined: boolean; joining: boolean; showBadge: boolean; term?: string; onJoin: () => void; onOpen: () => void }) {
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
              <span className="truncate text-[14.5px] font-extrabold leading-tight tracking-[-0.0125em]" style={{ color: INK }}><Highlight text={circle.name} term={term} /></span>
              {circle.is_official && showBadge && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[2px] text-[12.5px] font-bold" style={{ background: BUTTER, color: 'var(--ink)' }}>
                  <Sparkles className="size-3" strokeWidth={2.6} aria-hidden="true" />
                  CirclePact
                </span>
              )}
            </span>
            {circle.description && (
              <span className="mt-1 line-clamp-2 text-[12.5px] leading-[1.4]" style={{ color: MUTED }}>{circle.description}</span>
            )}
          </span>
        </button>
        {joined ? (
          <button type="button" onClick={onOpen} className="relative z-[1] inline-flex h-10 shrink-0 items-center gap-1 rounded-full border bg-white px-3.5 text-[12.5px] font-extrabold" style={{ borderColor: '#243B70', color: '#243B70' }}>
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            Open
          </button>
        ) : (
          <button
            type="button"
            onClick={onJoin}
            disabled={joining}
            className="relative z-[1] h-10 shrink-0 rounded-full px-4 text-[12.5px] font-extrabold text-[var(--circles)] transition active:scale-95 disabled:opacity-60"
            style={{ background: INK_BUTTON }}
          >
            {joining ? 'Joining…' : 'Join'}
          </button>
        )}
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t pt-2.5" style={{ borderColor: '#F1F3F6' }}>
        <Faces people={faces} />
        <span className="min-w-0 truncate text-[12.5px] font-semibold" style={{ color: line.warm ? WARM : MUTED }}>{line.text}</span>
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

/** Quick searches. The API matches circle names and descriptions, so each looks for a word stem. */
const TRY: { label: string; q: string }[] = [
  { label: '🏃 Fitness', q: 'fit' },
  { label: '📚 Exams', q: 'exam' },
  { label: '📖 Reading', q: 'read' },
  { label: '🧘 Calm', q: 'calm' },
  { label: '🗣️ Languages', q: 'language' },
  { label: '💰 Money', q: 'money' },
  { label: '✍️ Writing', q: 'writ' },
  { label: '📵 Screen time', q: 'screen' },
]

const RECENT_KEY = 'cp:circle-search-recent'

function readRecent(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

function saveRecent(term: string): string[] {
  const t = term.trim()
  if (t.length < 2) return readRecent()
  const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5)
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* private mode: no recent searches */
  }
  return next
}

function Label({ children, tone = MUTED, action }: { children: React.ReactNode; tone?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between px-1">
      <h3 className="flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: tone }}>{children}</h3>
      {action}
    </div>
  )
}

/**
 * "Find your people!": open circles anyone can join, from the Circles tab. Circles run by
 * CirclePact (the launch circles) lead, then circles with people you follow, then the most
 * active. One tap joins; the next step is the circle itself.
 *
 * Tapping the search box turns the sheet into a search screen: the red top folds down to
 * just the box and Cancel, and below it come recent searches, quick topics and the circles
 * run by CirclePact. Results appear as you type, with the match marked.
 */
export default function FindYourPeopleSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useBackToClose(open, onClose)
  const router = useRouter()
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  // The search screen stays until Cancel: closing it on blur moved everything as the keyboard
  // went down, so a tap on a result landed on whatever slid under the finger.
  const [focused, setFocused] = useState(false)
  const [recent, setRecent] = useState<string[]>([])
  const [joined, setJoined] = useState<DiscoverCircle[]>([])
  const [joining, setJoining] = useState<number | null>(null)
  const [starting, setStarting] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const discover = useDiscoverCircles(debounced, open)
  // The full list, for the search screen's "Run by CirclePact" before anything is typed.
  const everyone = useDiscoverCircles('', open)
  const term = debounced.trim()
  const found = discover.data || []
  // The server leaves out circles you're in, so one you just joined vanished on the next load and
  // the sheet could say there were none. It stays here, first, with Open, until the sheet closes.
  const justJoined = joined.filter((circle) => !found.some((other) => other.id === circle.id) && (!term || `${circle.name} ${circle.description}`.toLowerCase().includes(term.toLowerCase())))
  const circles = [...justJoined, ...found]
  const official = circles.filter((circle) => circle.is_official)
  const others = circles.filter((circle) => !circle.is_official)
  const searching = term.length > 0
  const searchMode = focused || query.trim().length > 0
  const typingAhead = query.trim() !== term || (searching && discover.isFetching)

  // Ideas to start from, without the ones that already exist for this person: circles they're
  // in, and open ones in the lists above (those have a Join button there).
  const mine = useCircles(open)
  const paused = usePaused('circles')
  const taken = [...((mine.data || []) as { name: string }[]), ...(everyone.data || []), ...circles]
  const ideas = paused || mine.isLoading || everyone.isLoading ? [] : circleIdeas().filter((idea) => !taken.some((circle) => sameCircleName(circle.name, idea.name)))
  const ideasHere = searching ? (typingAhead ? [] : matchCircleIdeas(ideas, term)) : searchMode ? [] : ideas

  const enterSearch = () => {
    setRecent(readRecent())
    setFocused(true)
  }

  const leaveSearch = () => {
    setQuery('')
    setDebounced('')
    setFocused(false)
    inputRef.current?.blur()
  }

  const pick = (text: string) => {
    setQuery(text)
    setDebounced(text)
    setRecent(saveRecent(text))
    inputRef.current?.blur()
  }

  // Closing the sheet takes its history step back a tick later, and that Back cancelled a
  // push made in the same tap, so tapping a circle seemed to do nothing. Wait for it first.
  const openCircle = (id: number) => {
    if (searching) saveRecent(term)
    closeThenNavigate(onClose, () => router.push(`/circles/${id}`))
  }

  // A circle with one person in it isn't in the list yet, only in search. So look first: if
  // someone already started this one, show it with its Join button instead of making a second.
  const startIdea = async (idea: CircleIdea) => {
    if (starting) return
    setStarting(idea.id)
    try {
      const found = await queryClient.fetchQuery({ queryKey: discoverKey(idea.name), queryFn: () => circleService.discover(idea.name), staleTime: 0, retry: false })
      if (found.some((circle) => sameCircleName(circle.name, idea.name))) {
        setQuery(idea.name)
        setDebounced(idea.name)
        toast('This one is already open. Join it!')
        return
      }
    } catch {
      // Couldn't look. New circle looks again by itself.
    } finally {
      setStarting(null)
    }
    closeThenNavigate(onClose, () => router.push(`/circles/create?idea=${idea.id}`))
  }

  const join = async (circle: DiscoverCircle) => {
    if (joining) return
    if (searching) setRecent(saveRecent(term))
    setJoining(circle.id)
    try {
      await circleService.join(circle.id)
      setJoined((previous) => [...previous.filter((other) => other.id !== circle.id), { ...circle, member_count: circle.member_count + 1 }])
      toast.success(`You're in ${circle.name}!`)
      void queryClient.invalidateQueries({ queryKey: ['circles'] })
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Couldn't join. Try again?")
    } finally {
      setJoining(null)
    }
  }

  if (!open) return null

  // Under the "Run by CirclePact" heading the badge would only repeat it; search results keep it.
  const rows = (list: DiscoverCircle[], highlight = '') => (
    <ul className="flex flex-col gap-2.5">
      {list.map((circle) => (
        <CircleRow
          key={circle.id}
          circle={circle}
          joined={circle.is_member || joined.some((other) => other.id === circle.id)}
          joining={joining === circle.id}
          showBadge={!!highlight}
          term={highlight}
          onJoin={() => void join(circle)}
          onOpen={() => openCircle(circle.id)}
        />
      ))}
    </ul>
  )

  const runByUs = (everyone.data || []).filter((circle) => circle.is_official)

  return (
    <BodyPortal>
      <div role="dialog" aria-modal="true" aria-label="Find your people" className="fixed inset-0 z-[90] flex items-end justify-center">
        <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0" style={{ background: 'rgba(15,16,20,0.55)' }} />
        <div
          className={`cp-sheet-rise relative flex w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-b-0 transition-[max-height,height] duration-300 ${searchMode ? 'h-[94vh] max-h-[94vh]' : 'max-h-[94vh]'}`}
          style={{ background: '#F7F8FA', borderColor: EDGE, boxShadow: '0 -10px 30px rgba(15,16,20,0.25)' }}
        >
          {/* Solid red top, in the Circles colour, edged by a thin white line round the curves. */}
          <header className="relative shrink-0 px-5 pb-5 pt-5 text-[var(--ink)]" style={{ background: BUTTER }}>
            {/* The title folds away while searching, so results get the room. */}
            <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${searchMode ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`} aria-hidden={searchMode || undefined}>
              <div className="overflow-hidden">
                <div className="flex items-start justify-between gap-3 pb-4">
                  <div className="min-w-0">
                    <h2 className="text-[25px] font-extrabold leading-[1] tracking-[-0.0225em]">Find your people!</h2>
                    <p className="mt-2.5 max-w-[300px] text-[13.5px] font-medium leading-[1.4]">
                      Who do you want to show up with? Join an open circle, post your first moment, and they&apos;ll keep you going.
                    </p>
                  </div>
                  <button type="button" onClick={onClose} aria-label="Close" tabIndex={searchMode ? -1 : 0} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/60">
                    <X className="size-5" strokeWidth={2.4} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <form
                role="search"
                className={`relative flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-white px-4 transition-shadow ${searchMode ? 'shadow-[0_0_0_3px_rgba(255,255,255,0.45),0_8px_22px_rgba(120,16,20,0.3)]' : 'shadow-[0_6px_18px_rgba(120,16,20,0.25)]'}`}
                onSubmit={(event) => {
                  event.preventDefault()
                  if (query.trim()) pick(query)
                }}
              >
                <Search className="size-[18px] shrink-0" style={{ color: searchMode ? INK_BUTTON : MUTED }} strokeWidth={2.4} aria-hidden="true" />
                {/* 16px text: smaller makes iPhone Safari zoom the page when the box is tapped. */}
                <input
                  ref={inputRef}
                  type="search"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={query}
                  onFocus={enterSearch}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={searchMode ? 'Fitness, exams, reading…' : 'What do you want to show up for?'}
                  aria-label="Search open circles"
                  className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] font-medium shadow-none outline-none ring-0 placeholder:font-normal focus:outline-none focus:ring-0 focus-visible:outline-none placeholder:text-[#8A8C93] [&::-webkit-search-cancel-button]:hidden"
                  style={{ color: INK }}
                />
                {typingAhead && query.trim() ? (
                  <MarkTicker size={16} label="Searching" />
                ) : query ? (
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(''); setDebounced(''); inputRef.current?.focus() }} aria-label="Clear search" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#F1F3F6]" style={{ color: MUTED }}>
                    <X className="size-3.5" strokeWidth={2.6} />
                  </button>
                ) : null}
              </form>
              {searchMode && (
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={leaveSearch} className="shrink-0 px-1.5 text-[13.5px] font-bold text-[var(--ink)]">
                  Cancel
                </button>
              )}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
            {searchMode && !searching && !typingAhead ? (
              /* The search screen before anything is typed. */
              <div className="flex flex-col gap-6">
                {recent.length > 0 && (
                  <section>
                    <Label
                      action={
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { try { localStorage.removeItem(RECENT_KEY) } catch { /* ignore */ } setRecent([]) }} className="text-[12.5px] font-bold" style={{ color: WARM }}>
                          Clear
                        </button>
                      }
                    >
                      Recent
                    </Label>
                    <ul className="overflow-hidden rounded-[18px] border bg-white" style={{ borderColor: LINE }}>
                      {recent.map((text) => (
                        <li key={text} className="border-b last:border-b-0" style={{ borderColor: '#F1F3F6' }}>
                          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(text)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                            <Clock3 className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold" style={{ color: INK }}>{text}</span>
                            <ArrowUpLeft className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <section>
                  <Label>What are you working on?</Label>
                  <ul className="flex flex-wrap gap-2">
                    {TRY.map((t) => (
                      <li key={t.q}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pick(t.q)}
                          className="h-10 rounded-full border bg-white px-4 text-[13px] font-bold transition active:scale-95"
                          style={{ borderColor: LINE, color: INK }}
                        >
                          {t.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
                {runByUs.length > 0 && (
                  <section>
                    <Label tone={WARM}>
                      <Sparkles className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
                      Run by CirclePact
                    </Label>
                    {rows(runByUs.slice(0, 4))}
                  </section>
                )}
              </div>
            ) : discover.isLoading || (searching && typingAhead && circles.length === 0) ? (
              <ul className="flex flex-col gap-2.5">
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </ul>
            ) : discover.isError ? (
              <div className="rounded-[22px] border bg-white p-5 text-center" style={{ borderColor: LINE }}>
                <p className="text-[14.5px] font-extrabold" style={{ color: INK }}>Couldn&apos;t load circles</p>
                <button type="button" onClick={() => void discover.refetch()} className="mt-3 h-10 rounded-full px-5 text-[13px] font-extrabold text-[var(--circles)]" style={{ background: INK_BUTTON }}>
                  Try again?
                </button>
              </div>
            ) : circles.length === 0 ? (
              <div className="rounded-[22px] border bg-white px-5 py-6 text-center" style={{ borderColor: LINE }}>
                <p className="text-[15px] font-extrabold tracking-[-0.01em]" style={{ color: INK }}>
                  {searching ? `No open circles for “${term}” yet` : 'No open circles yet'}
                </p>
                <p className="mt-1.5 text-[13px] leading-snug" style={{ color: MUTED }}>
                  {searching ? 'Why not start one? Open circles show up here for everyone.' : 'Be the first! Start one and invite your people.'}
                </p>
                {searching && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {TRY.filter((t) => t.q !== term.toLowerCase()).slice(0, 4).map((t) => (
                      <button key={t.q} type="button" onClick={() => pick(t.q)} className="h-9 rounded-full border bg-white px-3.5 text-[12.5px] font-bold" style={{ borderColor: LINE, color: INK }}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : searching ? (
              <section>
                <Label>
                  {circles.length} {circles.length === 1 ? 'circle' : 'circles'} for “{term}”
                </Label>
                {rows(circles, term)}
              </section>
            ) : (
              <div className="flex flex-col gap-6">
                {official.length > 0 && (
                  <section>
                    <Label tone={WARM}>
                      <Sparkles className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
                      Run by CirclePact
                    </Label>
                    {rows(official)}
                  </section>
                )}
                {others.length > 0 && (
                  <section>
                    <Label>{official.length > 0 ? 'More open circles' : 'Open circles'}</Label>
                    {rows(others)}
                  </section>
                )}
              </div>
            )}

            {!discover.isLoading && !discover.isError && <CircleIdeas className={circles.length === 0 ? 'mt-6' : ''} ideas={ideasHere} busyId={starting} onStart={(idea) => void startIdea(idea)} />}

            {/* "Don't see yours?" used to be a link card that closed the sheet in the same tap, so
                the sheet's own Back cancelled the trip and you landed on Circles again. Now one
                button, which waits for the sheet to close and then opens New circle. */}
            <div className="mt-7 flex flex-col items-center gap-2.5 pb-2">
              <p className="text-[12.5px] font-semibold" style={{ color: MUTED }}>Don&apos;t see yours?</p>
              <button
                type="button"
                onClick={() => closeThenNavigate(onClose, () => router.push('/circles/create'))}
                className="flex h-12 items-center gap-2 rounded-full px-6 text-[13.5px] font-extrabold text-[var(--circles)] transition active:scale-[0.97]"
                style={{ background: INK_BUTTON }}
              >
                <Plus className="size-[18px]" strokeWidth={2.8} aria-hidden="true" />
                Create a circle
              </button>
            </div>
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}
