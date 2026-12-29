'use client'

import { useEffect, useState } from 'react'
import { Camera, LogOut, X } from 'lucide-react'
import Sheet, { SheetButton, SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import { useAskForNewProof, useOptOutOfDare, useReviewDare } from '@/hooks/useDareMutations'
import { OPT_OUT_POINTS, UNPAID_POINTS } from '@/lib/dareView'

type View = 'pick' | 'not-done' | 'opt-out'

/**
 * Proof is in and it isn't a yes: ask for new proof (once), say it wasn't done, or opt out.
 * Opting out costs Circle Score points, so it says how many first and offers paying instead.
 */
export default function NotDoneSheet({
  dareId,
  doerName,
  reward,
  canPay,
  secondLook,
  askedAgain,
  startAt = 'pick',
  open,
  onClose,
  onPay,
}: {
  dareId: number
  doerName: string
  reward: number | null
  /** They have a UPI ID, so paying can happen now. */
  canPay: boolean
  /** They were marked not done and asked for a second look: this answer stands. */
  secondLook: boolean
  /** They were already asked for new proof once. */
  askedAgain: boolean
  startAt?: View
  open: boolean
  onClose: () => void
  /** "Mark done and pay" from the opt out question. Left out when there's no new proof to mark. */
  onPay?: () => void
}) {
  const [view, setView] = useState<View>(startAt)
  const review = useReviewDare()
  const askAgain = useAskForNewProof()
  const optOut = useOptOutOfDare()
  const busy = review.isPending || askAgain.isPending || optOut.isPending
  const points = reward ? UNPAID_POINTS : OPT_OUT_POINTS

  useEffect(() => {
    if (open) setView(startAt)
  }, [open, startAt])

  // The mutations say what went wrong; on a failure the sheet stays open.
  const run = async (work: Promise<unknown>) => {
    try {
      await work
      onClose()
    } catch {}
  }

  return (
    <Sheet open={open} onClose={onClose} label="Not done or opt out" locked={busy}>
      {view === 'pick' && (
        <>
          <SheetTitle>{secondLook ? 'After a second look' : 'What happened?'}</SheetTitle>
          <SheetGroup>
            {!askedAgain && (
              <SettingsButton
                icon={<Camera aria-hidden="true" />}
                title="Ask for new proof"
                sub={`${doerName} gets 24 more hours. You can ask once.`}
                onClick={() => void run(askAgain.mutateAsync(dareId))}
                disabled={busy}
              />
            )}
            <SettingsButton icon={<X aria-hidden="true" />} title={secondLook ? 'Still not done' : 'Not done'} sub={reward ? `${doerName} didn't do it. You don't pay ₹${reward}.` : `${doerName} didn't do it.`} onClick={() => setView('not-done')} disabled={busy} arrow />
            <SettingsButton icon={<LogOut aria-hidden="true" />} title="Opt out" sub={`You're backing out. Takes ${points} points off your Circle Score.`} onClick={() => setView('opt-out')} disabled={busy} arrow />
          </SheetGroup>
        </>
      )}
      {view === 'not-done' && (
        <>
          <SheetTitle sub={secondLook ? `${doerName} will be told. This answer stands, and they can't ask again.${reward ? ` You don't pay ₹${reward}.` : ''}` : `${doerName} will be told, and can ask you once to look again.${reward ? ` You don't pay ₹${reward}.` : ''}`}>{secondLook ? 'Keep it as not done?' : 'Mark as not done?'}</SheetTitle>
          <div className="flex flex-col gap-2">
            <SheetButton tone="danger" onClick={() => void run(review.mutateAsync({ dareId, done: false }))} disabled={busy}>
              {secondLook ? 'Still not done' : 'Not done'}
            </SheetButton>
            <SheetButton tone="quiet" onClick={() => setView('pick')} disabled={busy}>Back</SheetButton>
          </div>
        </>
      )}
      {view === 'opt-out' && (
        <>
          <SheetTitle
            sub={
              reward
                ? `It takes ${points} points off your Circle Score for 90 days. ${doerName} sees that you opted out and ₹${reward} wasn't paid. It isn't a fail for them. If you pay later, the points come back.`
                : `It takes ${points} points off your Circle Score for 90 days. ${doerName} sees that you opted out. It isn't a fail for them.`
            }
          >
            Opt out of this dare?
          </SheetTitle>
          <div className="flex flex-col gap-2">
            {onPay && (
              <SheetButton onClick={onPay} disabled={busy}>
                {!reward ? 'Mark done' : canPay ? `Mark done and pay ₹${reward}` : `Mark done, pay ₹${reward} later`}
              </SheetButton>
            )}
            <SheetButton tone="danger" onClick={() => void run(optOut.mutateAsync(dareId))} disabled={busy}>
              {optOut.isPending ? 'One moment…' : 'Opt out'}
            </SheetButton>
          </div>
        </>
      )}
    </Sheet>
  )
}
