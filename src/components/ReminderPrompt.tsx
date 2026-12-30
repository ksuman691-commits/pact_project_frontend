'use client'

import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/auth'
import CircleMark from '@/components/brand/CircleMark'
import Sheet, { SheetButton, SheetTitle, sheetLabel } from '@/components/ui/Sheet'
import { pushService } from '@/services/api'
import { isUpcoming, type TodayPact } from '@/hooks/useTodayStatus'
import { spanOf, type Per } from '@/lib/finishRule'
import { perOf, slot } from '@/lib/pactWhen'
import {
  enablePushOnThisDevice,
  MOMENT_POSTED_EVENT,
  notificationPermission,
  PushNotReadyError,
  pushSupport,
  reminderPromptSnoozed,
  forgetPushSync,
  resyncPush,
  snoozeReminderPrompt,
} from '@/lib/push'

const HOURS: { hour: 9 | 13 | 19; label: string }[] = [
  { hour: 9, label: '9 am' },
  { hour: 13, label: '1 pm' },
  { hour: 19, label: '7 pm' },
]

/**
 * "Want a nudge if you forget?" — offered once, right after a check-in, when
 * this phone can take push and hasn't been asked. Not on first launch: the
 * value is clearest right after you've posted. "Not now" waits two weeks.
 */
export default function ReminderPrompt() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [hour, setHour] = useState<9 | 13 | 19>(19)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{ day: number | null; title: string; per: Per } | null>(null)

  // A phone that already has push keeps the server's copy (and its time zone) fresh.
  useEffect(() => {
    if (user?.id) void resyncPush(user.id)
    else forgetPushSync()
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    let waitTimer: number | undefined
    const onPosted = (event: Event) => {
      if (pushSupport() !== 'supported' || notificationPermission() !== 'default' || reminderPromptSnoozed()) return
      const pactId = Number((event as CustomEvent).detail?.pactId)
      const today = queryClient
        .getQueriesData<TodayPact[]>({ queryKey: ['me-today'] })
        .flatMap(([, data]) => (Array.isArray(data) ? data : []))
        .find((p) => p.id === pactId)
      // Before the start date there was no check-in to talk about.
      if (today && isUpcoming(today)) return
      setPreview(today ? { day: today.day ?? null, title: today.title, per: perOf(today) } : null)
      // Wait for the camera sheet to close, or any other sheet, so this never sits on top of it.
      let tries = 0
      const check = () => {
        tries += 1
        // Also wait for the check-in celebration, so the two never sit on top of each other.
        if (!document.querySelector('[role="dialog"]') && !document.body.dataset.celebrating) {
          void pushService
            .vapidKey()
            .then(({ data }) => data?.enabled && setOpen(true))
            .catch(() => {})
          return
        }
        if (tries < 240) waitTimer = window.setTimeout(check, 500)
      }
      waitTimer = window.setTimeout(check, 400)
    }
    window.addEventListener(MOMENT_POSTED_EVENT, onPosted)
    return () => {
      window.removeEventListener(MOMENT_POSTED_EVENT, onPosted)
      if (waitTimer) window.clearTimeout(waitTimer)
    }
  }, [user?.id, queryClient])

  const close = useCallback(() => {
    snoozeReminderPrompt()
    setOpen(false)
  }, [])

  const turnOn = async () => {
    setBusy(true)
    try {
      const ok = await enablePushOnThisDevice()
      if (!ok) {
        // Declined in the browser's own dialog: don't ask again soon.
        snoozeReminderPrompt(60)
        setOpen(false)
        return
      }
      await pushService.updatePreferences({ daily_reminder: true, reminder_hour: hour })
      toast.success(`Reminders on. We'll nudge you at ${HOURS.find((h) => h.hour === hour)?.label} if a pact is still waiting.`)
      setOpen(false)
    } catch (error) {
      toast.error(error instanceof PushNotReadyError ? error.message : "Couldn't turn on reminders. Try again from Notifications.")
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  const nextDay = preview?.day ? preview.day + spanOf(preview.per) : null
  return (
    <Sheet open onClose={close} label="Turn on check-in reminders" locked={busy}>
      <div className="flex items-center gap-2 px-1 text-[13px] font-bold text-[#22663F]">
        <span className="flex size-6 items-center justify-center rounded-full bg-[#2E7D4F] text-white">
          <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
        </span>
        {preview?.day ? `${slot(preview.day, preview.per)} checked in` : 'Checked in for today'}
      </div>
      <SheetTitle sub="One reminder a day, only for a pact still waiting. It stops the moment you post.">Want a nudge if you forget?</SheetTitle>

      {preview && (
        <div className="flex items-center gap-3 rounded-[20px] border border-[var(--hairline)] bg-white p-3.5" aria-hidden="true">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--navy)]">
            <CircleMark size={24} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-bold leading-snug">{nextDay ? `${slot(nextDay, preview?.per ?? false)}: ${preview.title}` : preview.title}</span>
            <span className="block truncate text-[12.5px] text-[var(--muted)]">Add {preview.per ? `this ${preview.per}` : 'today'}&apos;s photo or video</span>
          </span>
        </div>
      )}

      <div>
        <p id="remind-at" className={sheetLabel}>Remind me at</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="remind-at">
          {HOURS.map((option) => {
            const on = option.hour === hour
            return (
              <button
                key={option.hour}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setHour(option.hour)}
                className={`h-12 rounded-[16px] border text-[13.5px] font-bold ${on ? 'border-[var(--navy)] bg-[var(--navy)] text-white' : 'border-[var(--hairline)] bg-white'}`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SheetButton onClick={() => void turnOn()} disabled={busy}>{busy ? 'Turning on…' : 'Turn on reminders'}</SheetButton>
        <SheetButton tone="quiet" onClick={close} disabled={busy}>Not now</SheetButton>
      </div>
    </Sheet>
  )
}
