'use client'

import LogoSpinner from '@/components/LogoSpinner'
import { useEffect, useMemo, useState } from 'react'
import { Copy } from 'lucide-react'
import toast from 'react-hot-toast'
import { CircleQR } from '@/components/CircleQR'
import { dareService } from '@/services/api'
import { useDareRewardStep } from '@/hooks/useDareMutations'
import { copyText } from '@/lib/circleInvite'
import { buildUpiUri, isLikelyMobile } from '@/lib/upi'
import { toErrorMessage } from '@/lib/errorMessages'
import Sheet, { SheetButton, SheetTitle } from '@/components/ui/Sheet'

type Payment = { status: string; amount: number; code: string; upi_id: string; payee_name?: string | null }

/**
 * The creator pays the dare's reward to the person who did it, in their own
 * UPI app. CirclePact never holds the money: we hand over the UPI ID, the
 * amount and a short code for the payment note, then ask "did you send it?".
 * The person paid confirms it arrived on their side.
 */
export default function DareRewardPaySheet({
  dareId,
  payeeName,
  open,
  onClose,
}: {
  dareId: number
  payeeName: string
  open: boolean
  onClose: () => void
}) {
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const step = useDareRewardStep()
  const mobile = typeof window !== 'undefined' && isLikelyMobile()

  useEffect(() => {
    if (!open) return
    let live = true
    setError(null)
    dareService
      .rewardStart(dareId)
      .then((res) => live && setPayment(res.data))
      .catch((err) => live && setError(toErrorMessage(err, "Couldn't load their payment details.")))
    return () => {
      live = false
    }
  }, [open, dareId])

  const uri = useMemo(
    () => (payment ? buildUpiUri({ upiId: payment.upi_id, payeeName: payment.payee_name || payeeName, note: `CirclePact dare ${payment.code}`, amount: payment.amount }) : ''),
    [payment, payeeName],
  )

  const copy = async (text: string, what: string) => {
    if (await copyText(text)) toast.success(`${what} copied`)
  }

  const markSent = async () => {
    await step.mutateAsync({ dareId, step: 'sent' })
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} label={`Pay ${payeeName}`} locked={step.isPending}>
      {!payment && !error && (
        <div className="flex justify-center py-10"><LogoSpinner size={32} /></div>
      )}
      {error && <p className="px-1 py-6 text-center text-[13.5px] text-[var(--muted)]">{error}</p>}
      {payment && (
        <>
          <SheetTitle sub="Send it in your UPI app, then tap I've paid. CirclePact never holds the money.">Pay {payeeName} ₹{payment.amount}</SheetTitle>
          {!mobile && (
            <div className="mx-auto rounded-[20px] border border-[var(--hairline)] bg-white p-3">
              <CircleQR url={uri} size={176} label={`UPI QR to pay ${payeeName} ₹${payment.amount}`} />
              <p className="mt-2 text-center text-[12.5px] text-[var(--muted)]">Scan with any UPI app</p>
            </div>
          )}
          <dl className="divide-y divide-[#ECEEF2] rounded-[20px] border border-[var(--hairline)] bg-white">
            <Row label="UPI ID" value={payment.upi_id} onCopy={() => copy(payment.upi_id, 'UPI ID')} />
            <Row label="Payment note, so they can match it" value={payment.code} onCopy={() => copy(payment.code, 'Note')} />
          </dl>
          <div className="flex flex-col gap-2">
            {mobile && (
              <a href={uri} className="flex h-[52px] items-center justify-center rounded-full bg-[var(--navy)] px-6 text-[14.5px] font-bold text-[var(--dare)]">
                Open UPI app
              </a>
            )}
            <SheetButton tone={mobile ? 'quiet' : 'dare'} onClick={() => void markSent()} disabled={step.isPending}>
              {step.isPending ? 'Saving…' : "I've paid"}
            </SheetButton>
          </div>
        </>
      )}
    </Sheet>
  )
}

function Row({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div className="flex min-h-[62px] items-center gap-3 pl-4 pr-2">
      <div className="min-w-0 flex-1">
        <dt className="text-[12.5px] text-[var(--muted)]">{label}</dt>
        <dd className="truncate text-[14px] font-bold">{value}</dd>
      </div>
      <button type="button" onClick={onCopy} aria-label={`Copy ${label}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)]">
        <Copy className="size-[18px]" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
