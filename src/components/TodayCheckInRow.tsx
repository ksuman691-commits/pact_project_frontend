'use client'

import CircleMark from '@/components/brand/CircleMark'
import CircleWatch from '@/components/brand/CircleWatch'
import SetupSlide, { useSetupSteps } from '@/components/home/SetupSlide'
import { MomentsRow, useTodayMoments, type MomentsCircle } from '@/components/home/TodayMoments'
import StoryViewer from '@/components/stories/StoryViewer'
import { PostTodaySheet } from '@/components/stories/StoryCirclesRow'
import { useState, type ReactNode } from 'react'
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

/**
 * The pact that closes next (1c, https://claude.ai/artifact/N6URxVHQcBqTvVAaipAD2q#artboard-Main3):
 * time left and "1 of N" on top, the whole title (two lines at most), how far along
 * the pact is, and a big Check in. A darker strip underneath says how many are left
 * today, the streak and who posted.
 */
function NextCard({
  pact,
  peers,
  onCapture,
  total,
  left,
  streak,
  onSeeAll,
}: {
  pact: TodayPact
  peers: MomentPerson[]
  onCapture: (pact: TodayPact) => void
  total: number
  left: number
  streak: number
  onSeeAll: () => void
}) {
  const w = useWindow(pact)
  const dayLabel = dayLabelOf(pact)
  const peersLine = peersLineOf(pact, peers)
  const title = cleanTitle(pact.title)
  const progress = pact.day && pact.total_days ? Math.min(1, Math.max(0, Number(pact.day) / Number(pact.total_days))) : null
  return (
    <section
      className="cp-inline overflow-hidden rounded-[24px] bg-[var(--navy)] text-white shadow-[0_14px_30px_-22px_rgba(31,58,147,0.9)]"
      style={{ ['--cp-r' as string]: '24px' }}
      aria-label={`Next up: ${title}${w.left ? `, ${w.left} left` : ''}`}
    >
      <div className="px-4 pb-3.5 pt-4">
        <div className="flex min-h-7 items-center justify-between gap-2">
          <div className="min-w-0 truncate text-[13px] font-bold text-[#C9D3F5]">
            Next up
            {(w.left || w.ends) && (
              <>
                {' · '}
                <span className="tabular-nums text-[var(--dare)]">{w.left ? `${w.left} left` : w.ends}</span>
              </>
            )}
          </div>
          {total > 1 && (
            <button
              type="button"
              onClick={onSeeAll}
              aria-label={`See all ${total} of today's pacts`}
              className="cp-hit relative flex h-7 shrink-0 items-center gap-0.5 rounded-full bg-white/[0.12] pl-2.5 pr-1.5 text-[12.5px] font-bold tabular-nums text-white"
              style={{ ['--cp-hit' as string]: '8px' }}
            >
              1 of {total}
              <ChevronRight className="size-3.5" strokeWidth={2.8} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="mt-2 flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <Link href={`/pacts/${pact.id}`} className="line-clamp-2 text-[19px] font-extrabold leading-[1.22] tracking-[-0.02em] text-white">
              {title}
            </Link>
            {pact.nudged_by?.count ? (
              // Being nudged is the point: say who, where you check in.
              <p key={pact.nudged_by.count} className="mt-1 truncate text-[12.5px] font-bold text-[var(--dare)]">{pact.nudged_by.line}</p>
            ) : null}
            {progress != null ? (
              <div className="mt-2.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-white/[0.18]" aria-hidden="true">
                  <div className="h-1.5 rounded-full bg-[var(--dare)]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <span className="whitespace-nowrap text-[12.5px] font-bold text-[#C9D3F5]">{dayLabel}</span>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onCapture(pact)}
            aria-label={`Check in to ${title}`}
            className="flex h-[52px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--dare)] px-[18px] text-[16px] font-extrabold text-[var(--ink)] transition active:scale-[0.97]"
          >
            <Camera className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
            Check in
          </button>
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-2 bg-black/[0.14] px-4 py-2.5 text-[13px] font-semibold text-[#DCE3F7]">
        <span className="shrink-0 tabular-nums">{left === 1 ? '1 left today' : `${left} left today`}</span>
        {streak > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="flex shrink-0 items-center gap-1">
              <Flame />
              {streak}-day streak
            </span>
          </>
        )}
        {peersLine && (
          <>
            <span aria-hidden="true">·</span>
            <span className="min-w-0 truncate">{peersLine}</span>
          </>
        )}
      </div>
    </section>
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

  // Waiting pacts first, the one whose day closes soonest at the front.
  const closesAt = (p: TodayPact) => (p.day_ends_at ? Date.parse(p.day_ends_at) : NaN)
  const waiting = pacts
    .filter((p) => !p.posted_today)
    .sort((a, b) => (Number.isFinite(closesAt(a)) ? closesAt(a) : Infinity) - (Number.isFinite(closesAt(b)) ? closesAt(b) : Infinity))
  const done = pacts.filter((p) => p.posted_today)
  const ordered = [...waiting, ...done]
  const next = waiting[0]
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
          {!next && (
          <div className="flex min-h-7 items-center gap-2 px-0.5">
            <span className="text-[15px] font-bold tabular-nums text-[var(--ink)]">
              {allDone ? (pacts.length === 1 ? 'Checked in today' : `All ${pacts.length} checked in`) : `${waiting.length} of ${pacts.length} left today`}
            </span>
            {pacts.length > 1 && (
              <button type="button" onClick={() => setListOpen(true)} className="cp-hit relative flex items-center text-[14px] font-bold text-[var(--navy)]" style={{ ['--cp-hit' as string]: '10px' }}>
                See all
                <ChevronRight className="size-4" strokeWidth={2.6} aria-hidden="true" />
              </button>
            )}
            <span className="flex-1" />
            {streak > 0 && <StreakChip streak={streak} />}
          </div>
          )}
          {next ? (
            <NextCard pact={next} peers={peers} onCapture={capture} total={pacts.length} left={waiting.length} streak={streak} onSeeAll={() => setListOpen(true)} />
          ) : (
            <div className="flex items-center gap-3 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] py-3 pl-4 pr-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#16A34A]">
                <Check className="size-5 text-white" strokeWidth={3} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold text-[var(--ink)]">You showed up for everything today</div>
                <p className="text-[12.5px] text-[var(--muted)]">Add another moment any time.</p>
              </div>
              <button
                type="button"
                onClick={() => (ordered.length === 1 ? capture(ordered[0]) : setListOpen(true))}
                className="flex h-9 shrink-0 items-center rounded-full border-[1.5px] border-[var(--hairline)] bg-[var(--card)] px-4 text-[14px] font-bold text-[var(--ink)] transition active:scale-[0.97]"
              >
                Add
              </button>
            </div>
          )}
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
