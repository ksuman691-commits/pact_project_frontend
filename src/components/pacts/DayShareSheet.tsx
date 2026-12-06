'use client'

import { useState } from 'react'
import { Columns2, Image as ImageIcon, Link2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import BodyPortal from '@/components/BodyPortal'
import { useBackToClose } from '@/hooks/useBackToClose'
import { buildDayCard, buildThenNowCard, sharePicture, type DayCardInput } from '@/lib/dayShareCard'

/** Share: this day as a picture, Day 1 vs today, or the pact. */
export default function DayShareSheet({
  open,
  onClose,
  link,
  dayCard,
  thenNow,
  onSharePact,
}: {
  open: boolean
  onClose: () => void
  link: string
  /** Set when this day can be shared as a picture. */
  dayCard: DayCardInput | null
  /** Set from Day 7 when Day 1 and this day both have a photo. */
  thenNow: { firstUrl: string; nowUrl: string; day: number; title: string; name: string } | null
  onSharePact: () => void
}) {
  useBackToClose(open, onClose)
  const [busy, setBusy] = useState<string | null>(null)
  if (!open) return null

  const run = async (key: string, make: () => Promise<Blob>, fileName: string, text: string) => {
    setBusy(key)
    try {
      const blob = await make()
      await sharePicture(blob, fileName, text, link)
      onClose()
    } catch {
      toast.error("Couldn't make the picture. Try again on your phone.")
    } finally {
      setBusy(null)
    }
  }

  const row = 'flex min-h-[56px] w-full items-center gap-3 rounded-[16px] px-4 text-left text-[15.5px] font-bold disabled:opacity-50'
  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[75] flex items-end" role="dialog" aria-modal="true" aria-label="Share">
        <button type="button" aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
        <div className="relative mx-auto w-full max-w-md rounded-t-[24px] bg-[var(--paper)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-[var(--ink)]">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[18px] font-extrabold">Share</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-11 items-center justify-center">
              <X className="size-5" />
            </button>
          </div>
          <div className="mt-1 flex flex-col gap-2">
            {dayCard && (
              <button
                type="button"
                disabled={busy != null}
                onClick={() => void run('day', () => buildDayCard(dayCard), `circlepact-day-${dayCard.day}.png`, `Day ${dayCard.day} of ${dayCard.total}: ${dayCard.title}`)}
                className={`${row} bg-[var(--navy)] text-white`}
              >
                <ImageIcon className="size-5" aria-hidden="true" />
                <span className="flex-1">{busy === 'day' ? 'Making the picture…' : `Day ${dayCard.day} of ${dayCard.total} as a picture`}</span>
              </button>
            )}
            {thenNow && (
              <button
                type="button"
                disabled={busy != null}
                onClick={() => void run('then', () => buildThenNowCard(thenNow), `circlepact-day-1-vs-${thenNow.day}.png`, `Day 1 vs Day ${thenNow.day}: ${thenNow.title}`)}
                className={`${row} border border-[var(--hairline)] bg-[var(--card)]`}
              >
                <Columns2 className="size-5" aria-hidden="true" />
                <span className="flex-1">{busy === 'then' ? 'Making the picture…' : `Day 1 vs Day ${thenNow.day}`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose()
                onSharePact()
              }}
              className={`${row} border border-[var(--hairline)] bg-[var(--card)]`}
            >
              <Link2 className="size-5" aria-hidden="true" />
              <span className="flex-1">The pact</span>
            </button>
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}
