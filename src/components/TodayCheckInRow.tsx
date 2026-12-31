'use client'

import CircleMark from '@/components/brand/CircleMark'
import CircleWatch from '@/components/brand/CircleWatch'
import HomeFoldedBar from '@/components/home/HomeFoldedBar'
import SetupSlide, { useSetupSteps } from '@/components/home/SetupSlide'
import WelcomeCard from '@/components/home/WelcomeCard'
import { useWelcome } from '@/lib/welcome'
import { useAuthStore } from '@/store/auth'
import { MomentsRow, useTodayMoments, type MomentsCircle } from '@/components/home/TodayMoments'
import StoryViewer from '@/components/stories/StoryViewer'
import WhichPactSheet from '@/components/pacts/WhichPactSheet'
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Camera, Check } from 'lucide-react'
import StreakChip from '@/components/StreakChip'
import { STORIES_ENABLED } from '@/lib/stories'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import { startsWhen } from '@/lib/startsWhen'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { useNow } from '@/hooks/useNow'
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import PostChoices, { type PostStart } from '@/components/pacts/PostChoices'
import type { MomentPerson } from '@/hooks/useMomentPeople'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory'
import { cleanTitle } from '@/lib/titleCase'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useDiscoverCircles } from '@/hooks/useDiscoverCircles'
import { circleService, type DiscoverCircle } from '@/services/api'
import { spanOf } from '@/lib/finishRule'
import { perOf, slotOf } from '@/lib/pactWhen'

/** Hours left until the end of the pact's last day: the midnight that starts end_date. */
function hoursLeft(pact: TodayPact): number | null {
  if (!pact.end_date) return null
  const end = new Date(`${pact.end_date.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(end.getTime())) return null
  const hours = Math.floor((end.getTime() - Date.now()) / 3_600_000)
  return hours < 0 ? null : hours
}

function endsLabel(hours: number): string {
  if (hours < 1) return 'Ends within the hour'
  if (hours < 24) return `Ends in ${hours}h`
  const days = Math.round(hours / 24)
  return `Ends in ${days} ${days === 1 ? 'day' : 'days'}`
}

/** "15h 12m", "48m", or "5 days" on a weekly pact: time left in this window. */
function leftLabel(ms: number): string {
  if (ms >= 2 * 86_400_000) return `${Math.floor(ms / 86_400_000)} days`
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`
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
    // How long this window is: a day, or a week or month for a weekly or monthly pact.
    span: spanOf(perOf(pact)) * 86_400_000,
    when: perOf(pact) ? `this ${perOf(pact)}` : 'today',
    lastHours: ms != null && ms < 3 * 3_600_000,
    ends: ms == null && hours != null && hours < 24 ? endsLabel(hours) : null,
  }
}

const dayLabelOf = (pact: TodayPact) => (pact.day && pact.total_days ? slotOf(pact.day, pact.total_days, perOf(pact)) : null)

function Flame() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="#E5363B" aria-hidden="true">
      <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" />
    </svg>
  )
}

/**
 * A check-in slide: the pact, the time left today, its place in today's list, and a small Check in.
 * A pact that hasn't started looks the same, but says when it starts and posts Day 0.
 */
function CheckInSlide({ pact, place, onCapture, onSeeAll }: { pact: TodayPact; place: string | null; onCapture: (pact: TodayPact, start?: PostStart) => void; onSeeAll: () => void }) {
  const w = useWindow(pact)
  const title = cleanTitle(pact.title)
  const dayLabel = dayLabelOf(pact)
  const starts = startsWhen(pact)
  const nudge = !starts && pact.nudged_by?.count ? pact.nudged_by.line : null
  const time = starts ? `Starts ${starts}` : w.left ? `${w.left} left` : w.ends
  const lastHours = !starts && w.lastHours
  return (
    <div
      data-post-row="8"
      className="flex h-[60px] items-center gap-2.5 rounded-[24px] bg-[var(--pacts-bg)] pl-[18px] pr-2 text-[var(--ink)]"
      role="group"
      aria-label={starts ? `${title}, starts ${starts}` : `Check in: ${title}${w.left ? `, ${w.left} left ${w.when}` : ''}`}
    >
      <div className="min-w-0 flex-1">
        <Link href={`/pacts/${pact.id}`} className="-my-[3px] block truncate py-[3px] text-[14px] font-bold leading-[19px] tracking-[-0.005em]">
          {title}
        </Link>
        <div className="mt-0.5 flex items-center text-[12.5px] font-semibold leading-4 text-[var(--muted)]">
          {nudge ? (
            <span className="truncate font-bold text-[var(--navy)]">{nudge}</span>
          ) : (
            <>
              {time && <span className={`shrink-0 tabular-nums ${lastHours ? 'font-bold text-[var(--warn-ink)]' : ''}`}>{time}</span>}
              {time && (place || dayLabel) && <span className="shrink-0 whitespace-pre"> · </span>}
              {place ? (
                <button type="button" onClick={onSeeAll} aria-label={`${place}: see ${starts ? 'all your pacts' : "all of today's pacts"}`} className="cp-hit relative min-w-0 truncate" style={{ ['--cp-hit' as string]: '12px' }}>
                  {place}
                </button>
              ) : (
                <span className="truncate">{dayLabel}</span>
              )}
            </>
          )}
        </div>
      </div>
      <PostChoices
        label={starts ? `${pact.posted_today ? 'Add another Day 0 moment to' : 'Post Day 0 to'} ${title}` : `Check in to ${title}`}
        onPale
        onPick={(start) => onCapture(pact, start)}
        wrapClassName="z-[4] shrink-0"
        className="flex h-11 items-center rounded-full bg-[var(--navy)] px-[18px] text-[13px] font-bold text-white transition active:scale-[0.96]"
      >
        {!starts ? 'Check in' : pact.posted_today ? 'Add' : 'Post Day 0'}
      </PostChoices>
    </div>
  )
}

/** The folded bar's check-in: the time left on the pact that closes next (or "Day 0" before it starts), and the camera. */
function FoldedCheckIn({ pact, onCapture }: { pact: TodayPact; onCapture: (pact: TodayPact, start?: PostStart) => void }) {
  const w = useWindow(pact)
  const title = cleanTitle(pact.title)
  const starts = startsWhen(pact)
  return (
    <button
      type="button"
      onClick={() => onCapture(pact)}
      aria-label={starts ? `Post Day 0 to ${title}, starts ${starts}` : `Check in to ${title}${w.left ? `, ${w.left} left ${w.when}` : ''}`}
      className="flex h-11 w-full items-center gap-2 rounded-full bg-[var(--pacts-bg)] pl-1.5 pr-1 text-left text-[var(--ink)] transition active:scale-[0.98]"
    >
      {w.ms != null && !starts ? (
        <CircleWatch size={32} elapsed={1 - Math.min(1, w.ms / w.span)} endsAt={w.endsAt} state="running" title={`${w.left} left to check in ${w.when}`} />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white">
          <CircleMark size={20} />
        </span>
      )}
      <span className={`min-w-0 flex-1 truncate text-[13px] font-bold tabular-nums ${w.lastHours && !starts ? 'text-[var(--warn-ink)]' : ''}`}>
        {starts ? (
          'Day 0'
        ) : w.left ? (
          <>
            {w.left}
            <span className="max-[389px]:hidden"> left</span>
          </>
        ) : (
          title
        )}
      </span>
      <span className="flex h-9 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-white max-[389px]:w-10" aria-hidden="true">
        <Camera className="size-5" strokeWidth={2.2} />
      </span>
    </button>
  )
}

/** The folded bar once every pact is in for today. */
function FoldedDone({ count, onAdd }: { count: number; onAdd: () => void }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      aria-label={`${count === 1 ? 'Checked in' : `All ${count} checked in`} today. Add another moment`}
      className="flex h-11 w-full items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--card)] pl-1.5 pr-3 text-left transition active:scale-[0.98]"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#243B70]">
        <Check className="size-4 text-white" strokeWidth={3} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-[var(--ink)]">All in today</span>
      <span className="shrink-0 text-[12.5px] font-bold text-[var(--navy)] max-[389px]:hidden">Add</span>
    </button>
  )
}

/** Everything's in for today: a calm green slide with Add. */
function DoneSlide({ count, streak, onAdd }: { count: number; streak: number; onAdd: () => void }) {
  return (
    <div className="flex h-[60px] items-center gap-3 rounded-[24px] border border-[var(--hairline)] bg-[var(--card)] pl-3 pr-2.5">
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-[#243B70]">
        <Check className="size-5 text-white" strokeWidth={3} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-extrabold text-[var(--ink)]">{count === 1 ? 'Checked in today!' : `All ${count} checked in!`}</div>
        <p className="flex items-center gap-1 truncate text-[12px] text-[var(--muted)]">
          {streak > 0 ? (
            <>
              <Flame />
              {streak}-day streak
            </>
          ) : (
            'Add another moment any time.'
          )}
        </p>
      </div>
      <button type="button" onClick={onAdd} className="flex h-11 shrink-0 items-center rounded-full bg-[#E9EEF8] px-[18px] text-[13px] font-bold text-[var(--ink)] transition active:scale-[0.96]">
        Add
      </button>
    </div>
  )
}

/** A circle run by CirclePact, suggested in the strip: butter like the Circles tab, one tap to join. */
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
    <div className="flex h-[60px] items-center gap-3 rounded-[24px] bg-[var(--circles)] pl-3 pr-2 text-[var(--ink)]">
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-white text-[17px]" aria-hidden="true">
        {circle.icon_emoji || circle.name.charAt(0)}
      </span>
      <Link href={`/circles/${circle.id}`} className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-extrabold leading-tight tracking-[-0.0075em]">{circle.name}</span>
        <span className="mt-0.5 block truncate text-[12px] font-semibold text-[var(--muted)]">
          {circle.active_this_week > 0 ? `${circle.active_this_week} showed up this week` : members} · join them?
        </span>
      </Link>
      {state === 'in' ? (
        <button type="button" onClick={() => router.push(`/circles/${circle.id}`)} className="relative z-[4] flex h-11 shrink-0 items-center rounded-full bg-[var(--navy)] px-[18px] text-[13px] font-bold text-[var(--circles)]">
          Open
        </button>
      ) : (
        <button type="button" onClick={() => void join()} disabled={state === 'joining'} className="relative z-[4] flex h-11 shrink-0 items-center rounded-full bg-[var(--navy)] px-[18px] text-[13px] font-bold text-[var(--circles)] transition active:scale-[0.96] disabled:opacity-70">
          {state === 'joining' ? 'Joining…' : 'Join'}
        </button>
      )}
    </div>
  )
}

/**
 * Home's slim Today strip: one 60px slide at a time, swiped sideways, with the next slide
 * peeking in. First the pacts still waiting for today's check-in (closing soonest first),
 * or one "all checked in" slide, or the pacts that haven't started when none is running, then open circles run by CirclePact to join. Nothing sits
 * under it (22 Dec 2026): "1 of 2" inside the slide opens the full list, and the streak is
 * in that list and round your photo.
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
  onCapture: (pact: TodayPact, start?: PostStart) => void
  onSeeAll: () => void
  onAddMoment: () => void
}) {
  // "1 of 2" while several wait, "1 left" when it's the last of today's, nothing for a single pact.
  const placeOf = (i: number) => (waiting.length > 1 ? `${i + 1} of ${waiting.length}` : total > 1 ? '1 left' : null)
  const slides: { key: string; node: ReactNode }[] = [
    ...(waiting.length > 0
      ? waiting.map((pact, i) => ({ key: `p${pact.id}`, node: <CheckInSlide pact={pact} place={placeOf(i)} onCapture={onCapture} onSeeAll={onSeeAll} /> }))
      : [{ key: 'done', node: <DoneSlide count={total} streak={streak} onAdd={onAddMoment} /> }]),
    ...suggestions.map((circle) => ({ key: `c${circle.id}`, node: <CircleSlide circle={circle} /> })),
  ]

  return (
    <ul className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4" aria-label="Today: check-ins and circles to join">
      {slides.map((slide) => (
        <li key={slide.key} className="shrink-0 snap-start" style={{ width: slides.length > 1 ? 'calc(100% - 22px)' : '100%' }}>
          {slide.node}
        </li>
      ))}
    </ul>
  )
}

/**
 * Home's Today (16 Dec 2026, 1c, https://claude.ai/artifact/N6URxVHQcBqTvVAaipAD2q#artboard-Main3):
 * the Moments row of faces first, then the navy card for the pact that closes next
 * (with "1 of N" inside it). It also owns the bar the
 * top folds into on scroll (HomeFoldedBar), which offers the same check-in.
 */
export default function TodayCheckInRow({
  onCreatePact,
  onCreateDare,
  notificationCount = 0,
  onNotificationsClick,
  peers = [],
  streak = 0,
  circles = [],
  openDare = null,
}: {
  onCreatePact?: () => void
  /** These three are for the bar Home's top folds into. */
  onCreateDare?: () => void
  notificationCount?: number
  onNotificationsClick?: () => void
  peers?: MomentPerson[]
  streak?: number
  /** The viewer's circles, for the Moments row. */
  circles?: MomentsCircle[]
  /** A dare someone sent to everyone: under the check-in, or above it once today's are all in. */
  openDare?: ReactNode
}) {
  const router = useRouter()
  const { pacts, upcoming, isLoading } = useTodayStatus()
  const [capturePact, setCapturePact] = useState<TodayPact | null>(null)
  const [postStart, setPostStart] = useState<PostStart | null>(null)
  const [listOpen, setListOpen] = useState(false)
  // Whose moments are open: yours, or a person's id.
  const [viewing, setViewing] = useState<'me' | number | null>(null)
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
  // Nothing running yet: the pacts still to start take the card, the one that starts first at the front.
  const early = pacts.length === 0 ? [...upcoming].sort((a, b) => String(a.start_date).localeCompare(String(b.start_date))) : []
  // Setup steps (first pact, photo, circle) sit under the card.
  const setup = useSetupSteps(pacts.length + upcoming.length)
  const showFirst = setup.steps.includes('first')
  // Just signed up and no pact yet: the welcome offers the first pact, so the setup steps don't.
  const user = useAuthStore((state) => state.user)
  const welcome = useWelcome(user?.id) && !isLoading && pacts.length + upcoming.length === 0
  const setupSteps = welcome ? setup.steps.filter((step) => step !== 'first') : setup.steps

  const capture = (pact: TodayPact, start: PostStart | null = null) => {
    if (STORIES_ENABLED) {
      setPostStart(start)
      setListOpen(false)
      setCapturePact(pact)
    } else {
      // Wait for the sheet's Back step, or it cancels the push.
      closeThenNavigate(() => setListOpen(false), () => router.push(`/pacts/${pact.id}`))
    }
  }

  const addMoment = () => {
    const choices = early.length > 0 ? early : ordered
    if (choices.length === 1) capture(choices[0])
    else setListOpen(true)
  }

  const setupRail =
    setupSteps.length === 0 ? null : (
      // A fresh row once the welcome goes: "Start your first pact" comes in at the front, and the browser would keep it scrolled past.
      <ul key={welcome ? 'welcome' : 'all'} className="scrollbar-hide -mx-4 flex snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4" style={{ gap: 8 }} aria-label="Get set up">
        {setupSteps.map((step, i) => (
          <SetupSlide
            key={step}
            step={step}
            position={i + 1}
            count={setupSteps.length}
            fullWidth={setupSteps.length === 1}
            width={`calc(100% - ${32 + 8}px)`}
            onSnooze={setup.snooze}
          />
        ))}
      </ul>
    )

  // Nothing left to check in to today: the open dare takes the check-in's place.
  const dareFirst = pacts.length > 0 && waiting.length === 0

  const momentsRow = STORIES_ENABLED ? (
    <MomentsRow data={moments} onViewOwn={() => setViewing('me')} onPost={addMoment} onView={(person) => setViewing(person.userId)} />
  ) : null

  return (
    <section aria-label="Today" className="mb-1 flex flex-col gap-2">
      {welcome && <WelcomeCard firstName={String(user?.full_name || user?.username || '').trim().split(/\s+/)[0]} />}
      {momentsRow}
      {!isLoading && dareFirst && openDare}
      {isLoading ? (
        <>
          <div className="pact-shimmer h-[60px] rounded-[24px]" aria-hidden="true" />
        </>
      ) : pacts.length === 0 && early.length === 0 && !showFirst && !welcome ? (
        <>
          <div className="flex items-center gap-2 px-0.5">
            <h2 className="text-[15px] font-extrabold tracking-[-0.005em] text-[var(--ink)]">Today</h2>
            {streak > 0 && <StreakChip streak={streak} />}
          </div>
          <div className="flex items-center gap-3 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] p-3">
            <CircleMark size={34} animation="draw" className="ml-1" />
            <div className="min-w-0 flex-1 px-1">
              <div className="text-[13px] font-bold text-[var(--ink)]">No active pact yet</div>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">Start one and show your circle how it goes.</p>
            </div>
            <button
              type="button"
              onClick={onCreatePact}
              className="flex h-11 shrink-0 items-center rounded-full bg-[var(--navy)] px-4 text-[13px] font-bold text-white transition hover:bg-[var(--navy-hover)] active:scale-[0.97]"
            >
              New pact
            </button>
          </div>
          {openDare}
          {setupRail}
        </>
      ) : pacts.length === 0 && early.length === 0 ? (
        <>
          {setupRail}
          {openDare}
        </>
      ) : (
        <>
          <h2 className="sr-only">Today</h2>
          <TodayStrip
            waiting={early.length > 0 ? early : waiting}
            total={early.length || pacts.length}
            streak={streak}
            suggestions={suggestions}
            onCapture={capture}
            onSeeAll={() => setListOpen(true)}
            onAddMoment={addMoment}
          />
          {!dareFirst && openDare}
          {setupRail}
        </>
      )}

      <HomeFoldedBar onCreatePact={onCreatePact} onCreateDare={onCreateDare} notificationCount={notificationCount} onNotificationsClick={onNotificationsClick}>
        {waiting.length > 0 || early.length > 0 ? <FoldedCheckIn pact={waiting[0] ?? early[0]} onCapture={capture} /> : pacts.length > 0 ? <FoldedDone count={pacts.length} onAdd={addMoment} /> : null}
      </HomeFoldedBar>

      <WhichPactSheet open={listOpen} onClose={() => setListOpen(false)} onPick={capture} />
      {capturePact && (
        <StoryCaptureSheet isOpen start={postStart} onClose={() => setCapturePact(null)} pactId={Number(capturePact.id)} pactTitle={capturePact.title} starts={startsWhen(capturePact)} notePrompt={dayNotePromptFor(capturePact)} metricUnit={metricUnit(capturePact?.title)} />
      )}
      {/* Yours first, then everyone in the row, one after another from the face you tapped. */}
      <StoryViewer
        open={viewing !== null}
        onClose={() => setViewing(null)}
        groups={[{ stories: moments.myStories }, ...moments.people]}
        startGroup={viewing === 'me' ? 0 : moments.people.findIndex((p) => p.userId === viewing) + 1}
      />
    </section>
  )
}
