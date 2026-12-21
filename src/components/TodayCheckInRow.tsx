'use client'

import CircleMark from '@/components/brand/CircleMark'
import CircleWatch from '@/components/brand/CircleWatch'
import SetupSlide, { useSetupSteps } from '@/components/home/SetupSlide'
import { MomentsRow, useTodayMoments, type MomentsCircle } from '@/components/home/TodayMoments'
import StoryViewer from '@/components/stories/StoryViewer'
import { PostTodaySheet } from '@/components/stories/StoryCirclesRow'
import { useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Camera, Check, ChevronRight, X } from 'lucide-react'
import StreakChip from '@/components/StreakChip'
import { STORIES_ENABLED } from '@/lib/stories'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import { useNow } from '@/hooks/useNow'
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import type { MomentPerson } from '@/hooks/useMomentPeople'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory'
import { cleanTitle } from '@/lib/titleCase'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useDiscoverCircles } from '@/hooks/useDiscoverCircles'
import { circleService, type DiscoverCircle } from '@/services/api'

/** Hours left until the end of the pact's last day (local midnight after end_date). */
function hoursLeft(pact: TodayPact): number | null {
  if (!pact.end_date) return null
  const end = new Date(`${pact.end_date.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(end.getTime())) return null
  end.setDate(end.getDate() + 1)
  const hours = Math.floor((end.getTime() - Date.now()) / 3_600_000)
  return hours < 0 ? null : hours
}

function endsLabel(hours: number): string {
  if (hours < 1) return 'Ends within the hour'
  if (hours < 24) return `Ends in ${hours}h`
  const days = Math.round(hours / 24)
  return `Ends in ${days} ${days === 1 ? 'day' : 'days'}`
}

/** "15h 12m", "48m": time left in today's window. */
function leftLabel(ms: number): string {
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`
}

function timeOf(iso?: string | null): string | null {
  if (!iso) return null
  const when = new Date(iso)
  if (Number.isNaN(when.getTime())) return null
  return when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase()
}

/** Today's check-in window for one pact: ms left and whether it's the last hours. */
function useWindow(pact: TodayPact) {
  // Ticks while the check-in is waiting, so the time left stays true.
  const now = useNow(30_000, !pact.posted_today)
  const endsAt = pact.day_ends_at ? Date.parse(pact.day_ends_at) : NaN
  const ms = Number.isFinite(endsAt) ? Math.max(0, endsAt - now) : null
  const hours = hoursLeft(pact)
  return {
    endsAt,
    ms,
    left: ms != null ? leftLabel(ms) : null,
    lastHours: ms != null && ms < 3 * 3_600_000,
    ends: ms == null && hours != null && hours < 24 ? endsLabel(hours) : null,
  }
}

const dayLabelOf = (pact: TodayPact) => (pact.day && pact.total_days ? `Day ${pact.day} of ${pact.total_days}` : null)

function peersLineOf(pact: TodayPact, peers: MomentPerson[]) {
  const circlePeers = pact.circle_id != null ? peers.filter((p) => p.circleId === Number(pact.circle_id)) : []
  const first = circlePeers[0]?.name?.split(' ')[0] || 'Someone'
  if (circlePeers.length === 1) return `${first} posted`
  if (circlePeers.length === 2) return `${first} and ${circlePeers[1].name?.split(' ')[0] || 'one other'} posted`
  if (circlePeers.length > 2) return `${first} and ${circlePeers.length - 1} others posted`
  return null
}

function Flame() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--dare)" aria-hidden="true">
      <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" />
    </svg>
  )
}

/** A check-in slide: the pact, the time left today, and a small Check in. */
function CheckInSlide({ pact, onCapture }: { pact: TodayPact; onCapture: (pact: TodayPact) => void }) {
  const w = useWindow(pact)
  const title = cleanTitle(pact.title)
  const dayLabel = dayLabelOf(pact)
  return (
    <div
      className="cp-inline flex h-[68px] items-center gap-3 rounded-[20px] bg-[var(--navy)] pl-3 pr-2.5 text-white [--cp-inline-gap:2.5px] [--cp-inline-w:1.25px] [--cp-r:20px]"
      aria-label={`Check in: ${title}${w.left ? `, ${w.left} left today` : ''}`}
    >
      {w.ms != null ? (
        <CircleWatch size={38} elapsed={1 - Math.min(1, w.ms / 86_400_000)} endsAt={w.endsAt} state="running" title={`${w.left} left to check in today`} />
      ) : (
        <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-white/15">
          <CircleMark size={22} />
        </span>
      )}
      <Link href={`/pacts/${pact.id}`} className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-extrabold leading-tight tracking-[-0.015em]">{title}</span>
        <span className="mt-0.5 block truncate text-[12px] font-semibold text-[#C9D3F5]">
          {pact.nudged_by?.count ? (
            <span className="text-[var(--dare)]">{pact.nudged_by.line}</span>
          ) : (
            <>
              {(w.left || w.ends) && <span className={`tabular-nums ${w.lastHours ? 'text-[#FFB4AE]' : 'text-[var(--dare)]'}`}>{w.left ? `${w.left} left` : w.ends}</span>}
              {(w.left || w.ends) && dayLabel ? ' · ' : ''}
              {dayLabel}
            </>
          )}
        </span>
      </Link>
      <button
        type="button"
        onClick={() => onCapture(pact)}
        aria-label={`Check in to ${title}`}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--dare)] px-3.5 text-[13.5px] font-extrabold text-[var(--ink)] transition active:scale-[0.96]"
      >
        <Camera className="size-4" strokeWidth={2.3} aria-hidden="true" />
        Check in
      </button>
    </div>
  )
}

/** Everything's in for today: a calm green slide with Add. */
function DoneSlide({ count, onAdd }: { count: number; onAdd: () => void }) {
  return (
    <div className="flex h-[68px] items-center gap-3 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] pl-3 pr-2.5">
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-[#16A34A]">
        <Check className="size-5 text-white" strokeWidth={3} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-extrabold text-[var(--ink)]">{count === 1 ? 'Checked in today!' : `All ${count} checked in!`}</div>
        <p className="truncate text-[12px] text-[var(--muted)]">Add another moment any time.</p>
      </div>
      <button type="button" onClick={onAdd} className="flex h-9 shrink-0 items-center rounded-full border-[1.5px] border-[var(--hairline)] px-3.5 text-[13.5px] font-bold text-[var(--ink)] transition active:scale-[0.96]">
        Add
      </button>
    </div>
  )
}

/** A circle run by CirclePact, suggested in the strip: red like the Circles tab, one tap to join. */
function CircleSlide({ circle }: { circle: DiscoverCircle }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [state, setState] = useState<'idle' | 'joining' | 'in'>(circle.is_member ? 'in' : 'idle')
  const join = async () => {
    if (state !== 'idle') return
    setState('joining')
    try {
      await circleService.join(circle.id)
      setState('in')
      toast.success(`You're in ${circle.name}!`)
      void queryClient.invalidateQueries({ queryKey: ['circles'] })
    } catch (error: any) {
      setState('idle')
      toast.error(error?.response?.data?.detail || "Couldn't join. Try again?")
    }
  }
  const members = circle.member_count >= 10 ? `${circle.member_count.toLocaleString('en-IN')} members` : 'Open to join'
  return (
    <div className="cp-inline flex h-[68px] items-center gap-3 rounded-[20px] bg-[var(--circles)] pl-3 pr-2.5 text-white [--cp-inline-gap:2.5px] [--cp-inline-w:1.25px] [--cp-r:20px]">
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-white text-[20px]" aria-hidden="true">
        {circle.icon_emoji || circle.name.charAt(0)}
      </span>
      <Link href={`/circles/${circle.id}`} className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-extrabold leading-tight tracking-[-0.015em]">{circle.name}</span>
        <span className="mt-0.5 block truncate text-[12px] font-semibold text-[#FFD9D6]">
          {circle.active_this_week > 0 ? `${circle.active_this_week} showed up this week` : members} · join them?
        </span>
      </Link>
      {state === 'in' ? (
        <button type="button" onClick={() => router.push(`/circles/${circle.id}`)} className="flex h-9 shrink-0 items-center rounded-full bg-white px-3.5 text-[13.5px] font-extrabold text-[var(--circles-deep)]">
          Open
        </button>
      ) : (
        <button type="button" onClick={() => void join()} disabled={state === 'joining'} className="flex h-9 shrink-0 items-center rounded-full bg-white px-3.5 text-[13.5px] font-extrabold text-[var(--circles-deep)] transition active:scale-[0.96] disabled:opacity-70">
          {state === 'joining' ? 'Joining…' : 'Join'}
        </button>
      )}
    </div>
  )
}

/**
 * Home's slim Today strip (21 Dec 2026): one 68px slide at a time, swiped sideways, with
 * the next slide peeking in. First the pacts still waiting for today's check-in (closing
 * soonest first), or one "all checked in" slide, then open circles run by CirclePact to
 * join. Under it, one quiet line: how many are left today and the streak (tap for the
 * full list), dots, and a small arrow to the next slide.
 */
function TodayStrip({
  waiting,
  total,
  streak,
  suggestions,
  onCapture,
  onSeeAll,
  onAddMoment,
}: {
  waiting: TodayPact[]
  total: number
  streak: number
  suggestions: DiscoverCircle[]
  onCapture: (pact: TodayPact) => void
  onSeeAll: () => void
  onAddMoment: () => void
}) {
  const railRef = useRef<HTMLUListElement>(null)
  const [index, setIndex] = useState(0)
  const slides: { key: string; node: ReactNode }[] = [
    ...(waiting.length > 0
      ? waiting.map((pact) => ({ key: `p${pact.id}`, node: <CheckInSlide pact={pact} onCapture={onCapture} /> }))
      : [{ key: 'done', node: <DoneSlide count={total} onAdd={onAddMoment} /> }]),
    ...suggestions.map((circle) => ({ key: `c${circle.id}`, node: <CircleSlide circle={circle} /> })),
  ]
  const many = slides.length > 1

  const go = (next: number) => {
    const rail = railRef.current
    const item = rail?.children[next] as HTMLElement | undefined
    if (!rail || !item) return
    rail.scrollTo({ left: item.offsetLeft - rail.offsetLeft - 16, behavior: 'smooth' })
  }

  return (
    <div>
      <ul
        ref={railRef}
        className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4"
        aria-label="Today: check-ins and circles to join"
        onScroll={(event) => {
          const rail = event.currentTarget
          const first = rail.children[0] as HTMLElement | undefined
          if (!first) return
          const step = first.offsetWidth + 8
          setIndex(Math.max(0, Math.min(slides.length - 1, Math.round(rail.scrollLeft / step))))
        }}
      >
        {slides.map((slide) => (
          <li key={slide.key} className="shrink-0 snap-start" style={{ width: many ? 'calc(100% - 30px)' : '100%' }}>
            {slide.node}
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex min-h-6 items-center gap-2 px-1">
        {total > 0 && (
          <button type="button" onClick={onSeeAll} className="cp-hit relative flex min-w-0 items-center gap-1.5 truncate text-[12.5px] font-bold text-[var(--muted)]" style={{ ['--cp-hit' as string]: '8px' }}>
            <span className="tabular-nums">{waiting.length === 0 ? 'All in today' : `${waiting.length} left today`}</span>
            {streak > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-0.5">
                  <Flame />
                  {streak}-day streak
                </span>
              </>
            )}
          </button>
        )}
        <span className="flex-1" />
        {many && (
          <>
            <span className="flex items-center gap-1" aria-hidden="true">
              {slides.map((slide, i) => (
                <span
                  key={slide.key}
                  className="h-1.5 rounded-full transition-all"
                  style={{ width: i === index ? 14 : 6, background: i === index ? (slide.key.startsWith('c') ? 'var(--circles)' : 'var(--navy)') : '#D4CBB8' }}
                />
              ))}
            </span>
            <button
              type="button"
              onClick={() => go(index + 1 >= slides.length ? 0 : index + 1)}
              aria-label={index + 1 >= slides.length ? 'Back to the first' : 'Next'}
              className="cp-hit relative flex size-6 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] text-[var(--ink)]"
              style={{ ['--cp-hit' as string]: '10px' }}
            >
              <ChevronRight className={`size-3.5 transition-transform ${index + 1 >= slides.length ? 'rotate-180' : ''}`} strokeWidth={2.8} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/** One row in the See all sheet. */
function TodayRow({ pact, first, onCapture }: { pact: TodayPact; first: boolean; onCapture: (pact: TodayPact) => void }) {
  const w = useWindow(pact)
  const dayLabel = dayLabelOf(pact)
  const postedAt = timeOf(pact.posted_at)
  return (
    <li className="flex items-center gap-3 border-b border-[var(--hairline)] py-3 last:border-b-0">
      {w.ms != null ? (
        <CircleWatch
          size={36}
          elapsed={1 - Math.min(1, w.ms / 86_400_000)}
          endsAt={w.endsAt}
          state={pact.posted_today ? 'done' : 'running'}
          title={pact.posted_today ? 'Checked in today' : `${w.left} left to check in today`}
        />
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--card-muted)]">
          <CircleMark size={22} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link href={`/pacts/${pact.id}`} className="block truncate text-[15px] font-bold text-[var(--ink)]">
          {pact.title}
        </Link>
        <p className="truncate text-[12.5px] text-[var(--muted)]">
          {pact.posted_today ? (
            <span className="font-bold text-[#15803D]">{postedAt ? `Checked in · ${postedAt}` : 'Checked in'}</span>
          ) : w.left || w.ends ? (
            <span className={`font-bold tabular-nums ${w.lastHours ? 'text-[#B42318]' : 'text-[var(--ink)]'}`}>{w.left ? `${w.left} left` : w.ends}</span>
          ) : null}
          {dayLabel && (pact.posted_today || w.left || w.ends) ? ' · ' : ''}
          {dayLabel}
        </p>
      </div>
      {pact.posted_today ? (
        <button
          type="button"
          onClick={() => onCapture(pact)}
          aria-label={`Add another moment to ${pact.title}`}
          className="flex h-9 shrink-0 items-center rounded-full border-[1.5px] border-[var(--hairline)] bg-[var(--card)] px-4 text-[14px] font-bold text-[var(--ink)] transition active:scale-[0.97]"
        >
          Add
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onCapture(pact)}
          aria-label={`Check in to ${pact.title}`}
          className={`flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] font-bold transition active:scale-[0.97] ${
            first ? 'bg-[var(--navy)] text-white' : 'border-[1.5px] border-[var(--navy)] text-[var(--navy)]'
          }`}
        >
          Check in
        </button>
      )}
    </li>
  )
}

/** See all: every pact for today, the ones closing soonest first, done ones last. */
function TodaySheet({ pacts, onClose, onCapture }: { pacts: TodayPact[]; onClose: () => void; onCapture: (pact: TodayPact) => void }) {
  useBackToClose(true, onClose)
  const left = pacts.filter((p) => !p.posted_today).length
  return (
    <div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-modal="true" aria-label="Today's pacts">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[var(--ink)]/40" onClick={onClose} />
      <div className="relative mx-auto flex max-h-[80vh] w-full max-w-md flex-col rounded-t-[18px] bg-[var(--paper)] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-[var(--ink)]">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[18px] font-extrabold tracking-[-0.02em]">Today</p>
            <p className="text-[13px] text-[var(--muted)]">{left === 0 ? `All ${pacts.length} checked in` : `${left} of ${pacts.length} left`}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full">
            <X className="size-5" />
          </button>
        </div>
        <ul className="-mx-1 mt-1 overflow-y-auto px-1">
          {pacts.map((pact, i) => (
            <TodayRow key={pact.id} pact={pact} first={i === 0 && !pact.posted_today} onCapture={onCapture} />
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * Home's Today (16 Dec 2026, 1c, https://claude.ai/artifact/N6URxVHQcBqTvVAaipAD2q#artboard-Main3):
 * the Moments row of faces first, then the navy card for the pact that closes next
 * (with "1 of N", the count left and the streak inside it), then `between` (the
 * story card).
 */
export default function TodayCheckInRow({
  onCreatePact,
  peers = [],
  streak = 0,
  circles = [],
  between,
}: {
  onCreatePact?: () => void
  peers?: MomentPerson[]
  streak?: number
  /** The viewer's circles, for the Moments row. */
  circles?: MomentsCircle[]
  /** Shown between the card and the Moments row (the story card). */
  between?: ReactNode
}) {
  const router = useRouter()
  const { pacts, allDone, isLoading } = useTodayStatus()
  const [capturePact, setCapturePact] = useState<TodayPact | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [viewing, setViewing] = useState<MomentPerson | null>(null)
  const [viewingOwn, setViewingOwn] = useState(false)
  const moments = useTodayMoments(circles)
  // Open circles run by CirclePact that the viewer isn't in: suggested after the check-ins.
  const discover = useDiscoverCircles('')
  const suggestions = (discover.data || []).filter((circle) => circle.is_official && !circle.is_member).slice(0, 3)

  // Waiting pacts first, the one whose day closes soonest at the front.
  const closesAt = (p: TodayPact) => (p.day_ends_at ? Date.parse(p.day_ends_at) : NaN)
  const waiting = pacts
    .filter((p) => !p.posted_today)
    .sort((a, b) => (Number.isFinite(closesAt(a)) ? closesAt(a) : Infinity) - (Number.isFinite(closesAt(b)) ? closesAt(b) : Infinity))
  const done = pacts.filter((p) => p.posted_today)
  const ordered = [...waiting, ...done]
  // Setup steps (first pact, photo, circle) sit under the card.
  const setup = useSetupSteps(pacts.length)
  const showFirst = setup.steps.includes('first')

  const capture = (pact: TodayPact) => {
    if (STORIES_ENABLED) {
      setListOpen(false)
      setCapturePact(pact)
    } else {
      // Wait for the sheet's Back step, or it cancels the push.
      closeThenNavigate(() => setListOpen(false), () => router.push(`/pacts/${pact.id}`))
    }
  }

  const setupRail =
    setup.steps.length === 0 ? null : (
      <ul className="scrollbar-hide -mx-4 flex snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4" style={{ gap: 8 }} aria-label="Get set up">
        {setup.steps.map((step, i) => (
          <SetupSlide
            key={step}
            step={step}
            position={i + 1}
            count={setup.steps.length}
            fullWidth={setup.steps.length === 1}
            width={`calc(100% - ${32 + 8}px)`}
            onCreatePact={onCreatePact}
            onSnooze={setup.snooze}
          />
        ))}
      </ul>
    )

  const momentsRow = STORIES_ENABLED ? (
    <MomentsRow data={moments} onViewOwn={() => setViewingOwn(true)} onPost={() => setPickerOpen(true)} onView={setViewing} />
  ) : null

  return (
    <section aria-label="Today" className="mb-1 flex flex-col gap-2.5">
      {momentsRow}
      {isLoading ? (
        <>
          <div className="pact-shimmer h-5 w-40 rounded" aria-hidden="true" />
          <div className="pact-shimmer h-[78px] rounded-[20px]" aria-hidden="true" />
        </>
      ) : pacts.length === 0 && !showFirst ? (
        <>
          <div className="flex items-center gap-2 px-0.5">
            <h2 className="text-[17px] font-extrabold tracking-[-0.01em] text-[var(--ink)]">Today</h2>
            {streak > 0 && <StreakChip streak={streak} />}
          </div>
          <div className="flex items-center gap-3 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] p-3">
            <CircleMark size={34} animation="draw" className="ml-1" />
            <div className="min-w-0 flex-1 px-1">
              <div className="text-[14.5px] font-bold text-[var(--ink)]">No active pact yet</div>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">Start one and show your circle how it goes.</p>
            </div>
            <button
              type="button"
              onClick={onCreatePact}
              className="flex h-11 shrink-0 items-center rounded-full bg-[var(--navy)] px-4 text-[14px] font-bold text-white transition hover:bg-[var(--navy-hover)] active:scale-[0.97]"
            >
              New pact
            </button>
          </div>
          {setupRail}
        </>
      ) : pacts.length === 0 ? (
        setupRail
      ) : (
        <>
          <h2 className="sr-only">Today</h2>
          <TodayStrip
            waiting={waiting}
            total={pacts.length}
            streak={streak}
            suggestions={suggestions}
            onCapture={capture}
            onSeeAll={() => setListOpen(true)}
            onAddMoment={() => (ordered.length === 1 ? capture(ordered[0]) : setListOpen(true))}
          />
          {setupRail}
        </>
      )}

      {between}

      {listOpen && <TodaySheet pacts={ordered} onClose={() => setListOpen(false)} onCapture={capture} />}
      {capturePact && (
        <StoryCaptureSheet isOpen onClose={() => setCapturePact(null)} pactId={Number(capturePact.id)} pactTitle={capturePact.title} notePrompt={dayNotePromptFor(capturePact)} metricUnit={metricUnit(capturePact?.title)} />
      )}
      {pickerOpen && (
        <PostTodaySheet
          circles={circles}
          onClose={() => setPickerOpen(false)}
          onPick={(pact) => {
            setPickerOpen(false)
            setCapturePact(pact)
          }}
        />
      )}
      <StoryViewer open={viewingOwn} onClose={() => setViewingOwn(false)} stories={moments.myStories} />
      <StoryViewer open={viewing !== null} onClose={() => setViewing(null)} stories={viewing?.stories ?? []} circleId={viewing?.circleId} circleName={viewing?.circleName} />
    </section>
  )
}
