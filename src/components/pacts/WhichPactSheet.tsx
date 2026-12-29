'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Check, Plus } from 'lucide-react'
import Sheet, { SheetButton, SheetTitle } from '@/components/ui/Sheet'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { useMyPacts } from '@/hooks/useMyPacts'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import { timeLeft } from '@/lib/timeLeft'
import { startsWhen } from '@/lib/startsWhen'
import { perOf, slotOf, slotShort } from '@/lib/pactWhen'

function clock(iso?: string | null) {
  const at = iso ? new Date(iso) : null
  return at && !Number.isNaN(at.getTime()) ? at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : null
}

function subLine(pact: TodayPact) {
  const starts = startsWhen(pact)
  if (starts) return `Starts ${starts} · posts as Day 0`
  if (pact.posted_today) {
    const per = perOf(pact)
    if (per) return `Posted this ${per}`
    const at = clock(pact.posted_at)
    return at ? `Posted at ${at}` : 'Posted today'
  }
  if (pact.nudged_by?.line) return pact.nudged_by.line
  const day = pact.day && pact.total_days ? slotOf(pact.day, pact.total_days, perOf(pact)) : null
  return [day, { week: 'Weekly', month: 'Monthly', day: null }[perOf(pact) || 'day'], pact.circle_name].filter(Boolean).join(' · ') || 'Waiting for today'
}

/**
 * Which pact is this moment for? The one list behind the camera button, "1 of 5" on Home and
 * your own face in the Moments row: waiting pacts first (soonest to close on top), then done ones, then those that haven't
 * started (posting there is Day 0).
 */
export default function WhichPactSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (pact: TodayPact) => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Which pact is it for?">
      {open && <List onClose={onClose} onPick={onPick} />}
    </Sheet>
  )
}

function List({ onClose, onPick }: { onClose: () => void; onPick: (pact: TodayPact) => void }) {
  const router = useRouter()
  const { pacts, upcoming, isLoading } = useTodayStatus()
  const mine = useMyPacts()
  // The last photo of each pact, so you recognise it before you read it.
  const photos = useMemo(() => {
    const map = new Map<number, string>()
    for (const p of ((mine.data as any)?.data || []) as any[]) if (p.proof_url && p.proof_type === 'photo') map.set(Number(p.id), p.proof_url)
    return map
  }, [mine.data])

  const closes = (p: TodayPact) => (p.day_ends_at ? Date.parse(p.day_ends_at) : Infinity)
  const waiting = pacts.filter((p) => !p.posted_today).sort((a, b) => closes(a) - closes(b))
  const soonest = [...upcoming].sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)))
  const ordered = [...waiting, ...pacts.filter((p) => p.posted_today), ...soonest]
  const left = waiting.length ? timeLeft(waiting[0].day_ends_at) : null

  if (!isLoading && ordered.length === 0) {
    return (
      <>
        <SheetTitle sub="Start one, then post your first moment to it.">No pact is running</SheetTitle>
        <SheetButton onClick={() => closeThenNavigate(onClose, () => router.push('/pacts/create'))}>Start a pact</SheetButton>
      </>
    )
  }

  return (
    <>
      <SheetTitle sub={isLoading ? undefined : pacts.length === 0 ? "None has started yet, so it goes up as Day 0." : waiting.length ? `${waiting.length} left.${left ? ` ${perOf(waiting[0]) ? `This ${perOf(waiting[0])}` : 'Today'} ends in ${left}.` : ''}` : `All ${pacts.length} posted today. You can add more.`}>{!isLoading && pacts.length === 0 ? 'Post a moment' : <>Post today&apos;s moment</>}</SheetTitle>
      <ul className="divide-y divide-[#ECEEF2] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white" aria-busy={isLoading}>
        {isLoading
          ? [0, 1, 2].map((i) => (
              <li key={i} className="flex h-[66px] items-center gap-3 px-2.5">
                <span className="pact-shimmer size-12 rounded-[14px]" />
                <span className="pact-shimmer h-4 w-1/2 rounded" />
              </li>
            ))
          : ordered.map((pact) => {
              const photo = photos.get(Number(pact.id))
              return (
                <li key={pact.id}>
                  <button type="button" onClick={() => onPick(pact)} aria-label={`${pact.posted_today ? 'Add another moment to' : 'Post to'} ${pact.title}`} className="flex min-h-[66px] w-full items-center gap-3 px-2.5 py-2 text-left active:bg-[var(--card-muted)]">
                    <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#E9EEF8] text-[14.5px] font-extrabold tabular-nums text-[var(--pacts-ink)]">
                      {pact.day ? slotShort(pact.day, perOf(pact)) : startsWhen(pact) ? 'D0' : null}
                      {photo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} alt="" className="absolute inset-0 size-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                      )}
                      {pact.posted_today && (
                        <span className="absolute inset-0 flex items-center justify-center bg-[#243B70]/80 text-white">
                          <Check className="size-6" strokeWidth={3} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[14px] font-bold leading-snug">{pact.title}</span>
                      <span className="block truncate text-[12.5px] text-[var(--muted)]">{subLine(pact)}</span>
                    </span>
                    <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full" style={pact.posted_today ? { background: '#ECEEF2', color: 'var(--ink)' } : { background: 'var(--dare)', color: 'var(--ink)' }}>
                      {pact.posted_today ? <Plus className="size-5" strokeWidth={2.4} /> : <Camera className="size-5" strokeWidth={2.2} />}
                    </span>
                  </button>
                </li>
              )
            })}
      </ul>
    </>
  )
}
