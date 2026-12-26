'use client'

import { useState } from 'react'
import { Columns2, Image as ImageIcon, Link2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { buildDayCard, buildThenNowCard, sharePicture, type DayCardInput } from '@/lib/dayShareCard'
import { slot, slotOf } from '@/lib/pactWhen'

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
  thenNow: { firstUrl: string; nowUrl: string; day: number; weekly?: boolean; title: string; name: string } | null
  onSharePact: () => void
}) {
  const [busy, setBusy] = useState<string | null>(null)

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

  return (
    <Sheet open={open} onClose={onClose} label="Share" locked={busy != null}>
      <SheetTitle>Share</SheetTitle>
      <SheetGroup>
        {dayCard && (
          <SettingsButton
            icon={<ImageIcon />}
            title={busy === 'day' ? 'Making the picture…' : `${slot(dayCard.day, Boolean(dayCard.weekly))} as a picture`}
            disabled={busy != null}
            arrow
            onClick={() => void run('day', () => buildDayCard(dayCard), `circlepact-day-${dayCard.day}.png`, `${slotOf(dayCard.day, dayCard.total, Boolean(dayCard.weekly))}: ${dayCard.title}`)}
          />
        )}
        {thenNow && (
          <SettingsButton
            icon={<Columns2 />}
            title={busy === 'then' ? 'Making the picture…' : `${slot(1, Boolean(thenNow.weekly))} next to ${slot(thenNow.day, Boolean(thenNow.weekly))}`}
            disabled={busy != null}
            arrow
            onClick={() => void run('then', () => buildThenNowCard(thenNow), `circlepact-day-1-vs-${thenNow.day}.png`, `${slot(1, Boolean(thenNow.weekly))} vs ${slot(thenNow.day, Boolean(thenNow.weekly))}: ${thenNow.title}`)}
          />
        )}
        <SettingsButton
          icon={<Link2 />}
          title="A link to the pact"
          arrow
          onClick={() => {
            onClose()
            onSharePact()
          }}
        />
      </SheetGroup>
    </Sheet>
  )
}
