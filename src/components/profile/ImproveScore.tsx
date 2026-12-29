'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, Check, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import { SettingsSwitch } from '@/components/profile/SettingsGroup'
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import Sheet, { SheetButton, SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { useCpScore } from '@/hooks/useCpScore'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import type { CpScoreStep } from '@/lib/api/cpScore'
import { pactInviteMessage } from '@/lib/inviteMessages'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory'
import { slotOf } from '@/lib/pactWhen'
import { enablePushOnThisDevice, isSubscribedHere, MOMENT_POSTED_EVENT, notificationPermission, PushNotReadyError, pushSupport } from '@/lib/push'
import { shareUrl } from '@/lib/siteUrl'
import { STORIES_ENABLED } from '@/lib/stories'
import { leftUntil } from '@/lib/timeLeft'
import { titleCase } from '@/lib/titleCase'
import { pushService } from '@/services/api'

const HOUR_LABEL: Record<number, string> = { 9: '9 am', 13: '1 pm', 19: '7 pm' }

/**
 * "Improve" under a Circle Score: what to do today and this week to raise it, each with the points it's
 * worth (the server works them out with the score's own formula: score_plan.py). One tap goes through
 * every pact still waiting today, camera after camera. A photo is always taken by the person: the
 * score is only worth something because it can't be posted for them.
 */
export default function ImproveScore({ open, onClose, userId }: { open: boolean; onClose: () => void; userId: number | null | undefined }) {
  const queryClient = useQueryClient()
  // The camera run: what's being posted now, and what comes after it.
  const [capture, setCapture] = useState<TodayPact | null>(null)
  const [nextTitle, setNextTitle] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const queue = useRef<TodayPact[]>([])
  const posted = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const onPosted = () => {
      posted.current = true
    }
    window.addEventListener(MOMENT_POSTED_EVENT, onPosted)
    return () => {
      window.removeEventListener(MOMENT_POSTED_EVENT, onPosted)
      window.clearTimeout(timer.current)
      delete document.body.dataset.postingRun
    }
  }, [])

  const show = useCallback((pact: TodayPact) => {
    posted.current = false
    setNextTitle(queue.current[0] ? titleCase(queue.current[0].title) : null)
    setCapture(pact)
  }, [])

  const start = (pacts: TodayPact[]) => {
    queue.current = pacts.slice(1)
    setRunning(true)
    show(pacts[0])
  }

  const afterCamera = useCallback(() => {
    setCapture(null)
    // Closed without posting: back to the plan, nothing more opens by itself.
    if (!posted.current) queue.current = []
    const next = queue.current.shift() ?? null
    if (next) document.body.dataset.postingRun = '1'
    let tries = 0
    // The "checked in" moment plays first; the next camera (or the plan) waits for it.
    const go = () => {
      tries += 1
      if (tries < 240 && (document.body.dataset.celebrating || document.querySelector('[role="dialog"]'))) {
        timer.current = window.setTimeout(go, 250)
        return
      }
      delete document.body.dataset.postingRun
      if (next) return show(next)
      setRunning(false)
      void queryClient.invalidateQueries({ queryKey: ['cp-score'] })
    }
    timer.current = window.setTimeout(go, 300)
  }, [queryClient, show])

  return (
    <>
      <Sheet open={open && !running} onClose={onClose} label="Improve your Circle Score">
        {open && !running && <Plan userId={userId} onClose={onClose} onPost={start} />}
      </Sheet>
      {capture &&
        createPortal(
          <StoryCaptureSheet
            key={capture.id}
            isOpen
            onClose={afterCamera}
            pactId={Number(capture.id)}
            pactTitle={capture.title}
            notePrompt={dayNotePromptFor(capture)}
            metricUnit={metricUnit(capture.title)}
            nextTitle={nextTitle}
          />,
          document.body,
        )}
    </>
  )
}

function Plan({ userId, onClose, onPost }: { userId: number | null | undefined; onClose: () => void; onPost: (pacts: TodayPact[]) => void }) {
  const router = useRouter()
  const { data } = useCpScore(userId)
  const { pacts, isLoading } = useTodayStatus()
  const plan = data?.plan
  const closes = (p: TodayPact) => (p.day_ends_at ? Date.parse(p.day_ends_at) : Infinity)
  const waiting = pacts.filter((p) => !p.posted_today).sort((a, b) => closes(a) - closes(b))
  const go = (href: string) => closeThenNavigate(onClose, () => router.push(href))

  const invite = async (step: CpScoreStep) => {
    if (!step.pact_id) return go('/pacts/create')
    const pact = pacts.find((p) => p.id === step.pact_id)
    const url = shareUrl(`/pacts/${step.pact_id}`)
    const message = pactInviteMessage({ title: titleCase(pact?.title), mine: true, day: pact?.day, totalDays: pact?.total_days, weekly: pact?.weekly })
    try {
      if (navigator.share) return await navigator.share({ text: message, url })
    } catch (error: any) {
      if (error?.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(`${message} ${url}`)
      toast.success('Invite copied. Paste it anywhere.')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  const steps: { step: CpScoreStep; title: string; sub: string; onClick?: () => void }[] = (plan?.steps ?? []).map((step) => {
    switch (step.key) {
      case 'post':
        return { step, title: 'Post every time this week', sub: 'On each day your pacts ask for one' }
      case 'finish':
        return { step, title: `Finish ${titleCase(step.title)}`, sub: step.ends_on ? `Added when it ends, ${new Date(`${step.ends_on}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'Added when it ends', onClick: () => go(`/pacts/${step.pact_id}`) }
      case 'start':
        return { step, title: 'Start a pact and finish it', sub: 'Added when it ends. Short ones count too', onClick: () => go('/pacts/create') }
      case 'cheer':
        return { step, title: `Like or comment on ${step.count ?? 5} more pacts`, sub: 'Other people’s, on Home', onClick: () => go('/feed') }
      default:
        return { step, title: 'Bring a friend in', sub: 'Counts once they join your pact and post', onClick: () => void invite(step) }
    }
  })

  // What counts this week first; finishing a pact pays out later, so it goes last.
  const later = (key: CpScoreStep['key']) => key === 'finish'
  steps.sort((a, b) => Number(later(a.step.key)) - Number(later(b.step.key)))

  const rises = plan != null && plan.in_a_week > plan.now
  return (
    <>
      <SheetTitle
        sub={
          !plan
            ? 'Post on the days your pacts need you, finish what you start, and cheer others on.'
            : rises
              ? `You’re at ${plan.now}. Keep to this for a week and you’d be at about ${plan.in_a_week}.`
              : `You’re at ${plan.now}. Keep to this and you’ll hold it.`
        }
      >
        Improve your Circle Score
      </SheetTitle>

      {!isLoading && pacts.length > 0 && (
        <SheetGroup title="Today">
          {waiting.length === 0 ? (
            <div className="flex min-h-[52px] items-center gap-3 px-4 py-2 text-[13.5px] font-bold">
              <Check className="size-[18px] shrink-0 text-[var(--navy)]" strokeWidth={2.6} aria-hidden="true" />
              Everything is posted. See you tomorrow.
            </div>
          ) : (
            waiting.map((pact) => (
              <button key={pact.id} type="button" onClick={() => onPost([pact])} disabled={!STORIES_ENABLED} className="flex min-h-[54px] w-full items-center gap-3 px-4 py-2 text-left active:bg-[var(--card-muted)]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-bold leading-snug">{titleCase(pact.title)}</span>
                  <span className="block truncate text-[12.5px] leading-snug text-[var(--muted)]">
                    {[pact.day ? slotOf(pact.day, pact.total_days, Boolean(pact.weekly)) : null, leftUntil(pact.day_ends_at)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Camera className="size-5 shrink-0 text-[var(--navy)]" strokeWidth={2} aria-hidden="true" />
              </button>
            ))
          )}
        </SheetGroup>
      )}
      {waiting.length > 0 && STORIES_ENABLED && (
        <SheetButton onClick={() => onPost(waiting)}>
          {waiting.length === 1 ? 'Post it now' : `Post ${waiting.length === 2 ? 'both' : `all ${waiting.length}`}, one after another`}
        </SheetButton>
      )}

      {steps.length > 0 && (
        <SheetGroup title="What adds points" note="Points are estimates.">
          {steps.map(({ step, title, sub, onClick }) => {
            const body = (
              <>
                <span className="flex h-7 w-[46px] shrink-0 items-center justify-center rounded-full bg-[var(--pacts-bg)] text-[12.5px] font-extrabold tabular-nums text-[var(--navy)]">+{step.points}</span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[13.5px] font-bold leading-snug">{title}</span>
                  <span className="block text-[12.5px] leading-snug text-[var(--muted)]">{sub}</span>
                </span>
                {onClick && <ChevronRight className="-mr-1 size-5 shrink-0 text-[var(--muted)]" aria-hidden="true" />}
              </>
            )
            const row = 'flex min-h-[54px] w-full items-center gap-3 px-4 py-2 text-left'
            return onClick ? (
              <button key={step.key} type="button" onClick={onClick} className={`${row} active:bg-[var(--card-muted)]`}>{body}</button>
            ) : (
              <div key={step.key} className={row}>{body}</div>
            )
          })}
        </SheetGroup>
      )}

      <Reminder onSettings={() => go('/notifications/preferences')} />
    </>
  )
}

/** The part that runs by itself: a reminder each day a pact is still waiting. */
function Reminder({ onSettings }: { onSettings: () => void }) {
  const [on, setOn] = useState<boolean | undefined>(undefined)
  const [hour, setHour] = useState(19)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let gone = false
    void Promise.all([isSubscribedHere().catch(() => false), pushService.getPreferences().then((r) => r.data).catch(() => null)]).then(([here, prefs]) => {
      if (gone) return
      setHour(prefs?.reminder_hour ?? 19)
      setOn(here && prefs?.daily_reminder !== false)
    })
    return () => {
      gone = true
    }
  }, [])

  const toggle = async () => {
    // Blocked, or an iPhone without the Home Screen app: that page says what to do.
    if (!on && (pushSupport() !== 'supported' || notificationPermission() === 'denied')) return onSettings()
    setBusy(true)
    try {
      if (!on && !(await enablePushOnThisDevice())) return
      await pushService.updatePreferences({ daily_reminder: !on })
      setOn(!on)
    } catch (error) {
      toast.error(error instanceof PushNotReadyError ? error.message : "Couldn't change that. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <SheetGroup>
      <SettingsSwitch title="Remind me every day" sub={`At ${HOUR_LABEL[hour] ?? '7 pm'}, only if a pact is still waiting`} on={on} busy={busy} onToggle={() => void toggle()} />
    </SheetGroup>
  )
}
