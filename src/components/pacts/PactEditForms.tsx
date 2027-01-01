'use client'

import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import toast from 'react-hot-toast'
import { SheetButton, SheetGroup, SheetTitle, sheetInput, sheetLabel } from '@/components/ui/Sheet'
import { pactService } from '@/services/api'
import { lastDayOn } from '@/lib/pactEnded'
import { queryKeys } from '@/lib/queryKeys'
import { spanOf } from '@/lib/finishRule'
import { lengthOf } from '@/lib/pactRhythm'
import { perOf, slot } from '@/lib/pactWhen'
import { addIsoDays, daysCovered, FREE_DAYS, MAX_AHEAD, MAX_PACT_DAYS, pactDates, sayDate, sayDay, wholeEnd } from '@/lib/pactDates'

/*
 * What a creator can change on a running pact: its words, its dates, its length. Shown inside a
 * Sheet by the "⋯" on the pact page (PactOwnerMenu) and on the pact card (FeedPactCard).
 */
export type PactEditView = 'edit' | 'dates' | 'extend'

type PactLike = {
  id: number | string
  title?: string
  description?: string | null
  media_locked?: boolean
  watch_price?: number | null
  /** How many others joined; the server tells only the creator. */
  joined_others?: number | null
  total_days?: number | null
  duration_days?: number | null
  days_completed?: number | null
  end_date?: string | null
  start_date?: string | null
  proof_submission_frequency?: string | null
}

/** What can be added, in days; a weekly or monthly pact grows by whole weeks or months. The server takes up to 90. */
const EXTEND_OPTIONS = { day: [7, 14, 21, 30], week: [7, 14, 28, 56], month: [30, 60, 90] }

/** People pay to watch it, so what they paid for stays as it was. */
export const isPaidPact = (pact: PactLike): boolean => Boolean(pact.media_locked && pact.watch_price)

export function extendTitle(pact: PactLike): string {
  const per = perOf(pact)
  return per === 'month' ? 'Add months' : per ? 'Add weeks' : 'Add days'
}

export const pactEditLabel = (pact: PactLike, view: PactEditView): string => (view === 'edit' ? 'Edit pact' : view === 'dates' ? 'Dates' : extendTitle(pact))

export function serverReason(error: any, fallback: string): string {
  return typeof error?.response?.data?.detail === 'string' && error.response.data.detail ? error.response.data.detail : fallback
}

interface Props {
  pact: PactLike
  view: PactEditView
  /** Saved, or nothing to save: close the sheet. */
  onDone: () => void
  busy: boolean
  onBusy: (busy: boolean) => void
}

export default function PactEditForms({ pact, view, onDone, busy, onBusy }: Props) {
  const queryClient = useQueryClient()

  const save = async (work: () => Promise<unknown>, done: string, fallback: string, everywhere = false) => {
    onBusy(true)
    try {
      await work()
      await (everywhere
        ? // New dates renumber photos, comments and notes, so anything on screen may be out of date.
          queryClient.invalidateQueries()
        : Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.feed.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.pacts.all }),
            queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
            queryClient.invalidateQueries({ queryKey: ['me-today'] }),
          ]))
      toast.success(done)
      onDone()
    } catch (error: any) {
      toast.error(serverReason(error, fallback))
    } finally {
      onBusy(false)
    }
  }

  const props = { pact, busy, save, onDone }
  return view === 'edit' ? <Words {...props} /> : view === 'dates' ? <Dates {...props} /> : <Longer {...props} />
}

type FormProps = Pick<Props, 'pact' | 'busy' | 'onDone'> & { save: (work: () => Promise<unknown>, done: string, fallback: string, everywhere?: boolean) => Promise<void> }

function Words({ pact, busy, save, onDone }: FormProps) {
  const [title, setTitle] = useState(pact.title ?? '')
  const [details, setDetails] = useState(pact.description ?? '')
  const paid = isPaidPact(pact)

  const submit = () => {
    const nextTitle = title.trim()
    if (!nextTitle) return toast.error('A pact needs a title.')
    const body: Record<string, string> = {}
    if (nextTitle !== (pact.title ?? '').trim()) body.title = nextTitle
    if (!paid && details !== (pact.description ?? '')) body.description = details
    if (Object.keys(body).length === 0) return onDone()
    void save(() => pactService.update(Number(pact.id), body), 'Pact updated', "Couldn't save. Try again.")
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <SheetTitle sub={paid ? 'People paid to watch this pact, so you can fix small typos in the title only.' : undefined}>Edit pact</SheetTitle>
      <div>
        <label className={sheetLabel} htmlFor="pact-title">Title</label>
        <input id="pact-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={`${sheetInput} h-[52px] font-semibold`} />
      </div>
      <div>
        <label className={sheetLabel} htmlFor="pact-details">Details</label>
        <textarea
          id="pact-details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          disabled={paid}
          rows={3}
          placeholder="What counts, the rule, anything that helps people keep you honest"
          className={`${sheetInput} resize-none py-3 leading-[1.4]`}
        />
      </div>
      <SheetButton type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</SheetButton>
    </form>
  )
}

/** A date as a row, in words ("Fri, 1 Jan"). A tap opens the phone's own picker, which lies over it unseen. */
function DateRow({ name, value, min, max, fixed, onChange }: { name: string; value: string; min: string; max: string; fixed?: boolean; onChange: (iso: string) => void }) {
  return (
    <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 text-[14px] font-bold">
      <span>{name}</span>
      {fixed ? (
        <span className="text-[14.5px] font-semibold text-[var(--muted)]">{sayDay(value)}</span>
      ) : (
        <span className="relative flex h-11 items-center gap-2 rounded-[12px] bg-[#E9EEF8] px-3.5 text-[14.5px] text-[var(--pacts-ink)] focus-within:shadow-[inset_0_0_0_2px_var(--navy)]">
          {sayDay(value)}
          <CalendarDays className="size-[17px]" strokeWidth={2.2} aria-hidden="true" />
          <input
            type="date"
            aria-label={name}
            value={value}
            min={min}
            max={max}
            // On a computer only the small icon would open it, and that can't be seen here.
            onClick={(e) => {
              try {
                e.currentTarget.showPicker()
              } catch {
                // Older browsers open it by themselves.
              }
            }}
            onChange={(e) => {
              const picked = e.target.value
              // Some pickers let a date outside the limits through. Cleared: the date stays.
              if (picked) onChange(picked < min ? min : picked > max ? max : picked)
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </span>
      )}
    </div>
  )
}

function Dates({ pact, busy, save, onDone }: FormProps) {
  const now = pactDates(pact)
  const per = perOf(pact)
  const [start, setStart] = useState(now?.start ?? '')
  const [last, setLast] = useState(now?.last ?? '')
  if (!now) return null

  const length = daysCovered(start, last)
  const day = daysCovered(start, now.today)
  const changed = start !== now.start || last !== now.last
  const later = start > now.start
  const others = Number(pact.joined_others ?? 0)
  // Before the first days are over anything from today on; after that, only later than it is.
  const soonestLast = [start, now.today, now.open ? start : now.last].sort()[2]

  return (
    <>
      <SheetTitle sub={now.open ? `You can move the start until the end of Day ${FREE_DAYS}. The last day can move later any time.` : `The start stays after Day ${FREE_DAYS}. The last day can still move later.`}>Dates</SheetTitle>
      <SheetGroup>
        <DateRow
          name="Starts"
          value={start}
          min={now.start < now.today ? now.start : now.today}
          max={addIsoDays(now.today, MAX_AHEAD)}
          fixed={!now.open}
          onChange={(iso) => {
            // The length goes with it, so 21 days stay 21 days.
            setStart(iso)
            const moved = addIsoDays(iso, length - 1)
            setLast(moved < now.today ? now.today : moved)
          }}
        />
        <DateRow name="Last day" value={last} min={soonestLast} max={addIsoDays(start, MAX_PACT_DAYS - 1)} onChange={(iso) => setLast(per ? wholeEnd(start, iso, per) : iso)} />
      </SheetGroup>
      <div className="flex flex-col gap-1 px-1 text-[13px] leading-snug" aria-live="polite">
        <p className="font-semibold">
          {lengthOf(length, per)} · {day >= 1 ? `today is ${slot(day, per)}` : `starts ${sayDate(start, now.today)}`}
        </p>
        {later && now.started && Number(pact.days_completed ?? 0) > 0 && <p className="text-[var(--muted)]">Photos from before {sayDate(start)} stay as Day 0. They won&apos;t count toward finishing.</p>}
        {changed && others > 0 && <p className="text-[var(--muted)]">{others === 1 ? "1 person joined. They'll be told." : `${others} people joined. They'll be told.`}</p>}
      </div>
      <SheetButton
        disabled={busy}
        onClick={() => {
          if (!changed) return onDone()
          void save(() => pactService.changeDates(Number(pact.id), { start_date: start, last_day: last }), 'Dates changed', "Couldn't change the dates. Try again.", true)
        }}
      >
        {busy ? 'Saving…' : 'Save dates'}
      </SheetButton>
    </>
  )
}

function Longer({ pact, busy, save }: FormProps) {
  const per = perOf(pact)
  const title = extendTitle(pact)
  const [extra, setExtra] = useState(EXTEND_OPTIONS[per || 'day'][0])
  const total = Number(pact.total_days ?? pact.duration_days ?? 0)
  const lastDay = lastDayOn(pact.end_date, extra)
  let sum: ReactNode = `+${lengthOf(extra, per)}`
  if (total) sum = `${lengthOf(total, per)} → ${lengthOf(total + extra, per)}`

  return (
    <>
      <SheetTitle sub="Keep going without starting over. Your streak and moments stay.">{title}</SheetTitle>
      <div className={`grid ${per === 'month' ? 'grid-cols-3' : 'grid-cols-4'} gap-2`} role="radiogroup" aria-label={`${title.slice(4)} to add`}>
        {EXTEND_OPTIONS[per || 'day'].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={extra === n}
            onClick={() => setExtra(n)}
            className={`h-[60px] rounded-[18px] text-[16px] font-extrabold tabular-nums tracking-[-0.01em] ${extra === n ? 'bg-[var(--navy)] text-white' : 'border border-[var(--hairline)] bg-white'}`}
          >
            +{n / spanOf(per)}
          </button>
        ))}
      </div>
      <p className="px-1 text-[13px] font-semibold">
        {sum}
        {lastDay ? ` · last day ${lastDay}` : ''}
      </p>
      <SheetButton onClick={() => void save(() => pactService.extend(Number(pact.id), extra), `Extended by ${lengthOf(extra, per)}`, "Couldn't extend this pact. Try again.")} disabled={busy}>
        {busy ? 'Adding…' : `Add ${lengthOf(extra, per)}`}
      </SheetButton>
    </>
  )
}
