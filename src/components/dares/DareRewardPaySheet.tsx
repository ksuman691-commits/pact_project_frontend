'use client'

import LogoSpinner from '@/components/LogoSpinner'
import { useEffect, useMemo, useState } from 'react'
import { Copy, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import PayByHand from '@/components/tips/PayByHand'
import UpiRefField from '@/components/tips/UpiRefField'
import { CircleQR } from '@/components/CircleQR'
import { dareService } from '@/services/api'
import { useDareRewardStep } from '@/hooks/useDareMutations'
import { copyText } from '@/lib/circleInvite'
import { buildUpiUri, isLikelyMobile, maskUpiId, upiRefDigits, upiRefOk } from '@/lib/upi'
import { toErrorMessage } from '@/lib/errorMessages'
import Sheet, { SheetButton, SheetTitle } from '@/components/ui/Sheet'

type Payment = { status: string; amount: number; code: string; upi_id: string; payee_name?: string | null }

/**
 * The creator pays the dare's reward to the person who did it, in their own
 * UPI app. CirclePact never holds the money, and a web app can't see whether a
 * payment went through, so coming back we ask. The person paid confirms it
 * arrived on their side.
 *
 * On a phone they pay by hand (PayByHand): UPI apps refuse a payment to a person that
 * starts from a link. On a computer they scan the QR with their phone.
 */
export default function DareRewardPaySheet({
  dareId,
  payeeName,
  amount,
  ready = true,
  open,
  onClose,
}: {
  dareId: number
  payeeName: string
  amount?: number | null
  /** False while "done" is still being saved: the server only hands over payment details after it. */
  ready?: boolean
  open: boolean
  onClose: () => void
}) {
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stage, setStage] = useState<'pay' | 'ask'>('pay')
  const [shown, setShown] = useState(false)
  const [upiRef, setUpiRef] = useState('')
  const step = useDareRewardStep()
  const mobile = typeof window !== 'undefined' && isLikelyMobile()

  useEffect(() => {
    if (!open) return
    setStage('pay')
    setShown(false)
    setUpiRef('')
  }, [open])

  useEffect(() => {
    if (!open || !ready) return
    let live = true
    setError(null)
    dareService
      .rewardStart(dareId)
      .then((res) => live && setPayment(res.data))
      .catch((err) => live && setError(toErrorMessage(err, "Couldn't load their payment details.")))
    return () => {
      live = false
    }
  }, [open, ready, dareId])

  const uri = useMemo(
    () => (payment ? buildUpiUri({ upiId: payment.upi_id, payeeName: payment.payee_name || payeeName, note: `CirclePact dare ${payment.code}`, amount: payment.amount }) : ''),
    [payment, payeeName],
  )

  const copy = async (text: string, what: string) => {
    if (await copyText(text)) toast.success(`${what} copied`)
  }

  const markSent = async () => {
    try {
      await step.mutateAsync({ dareId, step: 'sent', upiRef: upiRefDigits(upiRef) })
      onClose()
    } catch {
      // The step says what went wrong; the sheet stays open to try again.
    }
  }

  const rupees = `₹${payment?.amount ?? amount ?? ''}`

  if (stage === 'ask' && payment) {
    return (
      <Sheet open={open} onClose={onClose} label={`Did ${rupees} go through?`} locked={step.isPending}>
        <SheetTitle sub={`${payeeName} will be asked to check it arrived.`}>Did {rupees} go through?</SheetTitle>
        <UpiRefField value={upiRef} onChange={setUpiRef} name={payeeName} disabled={step.isPending} />
        <div className="grid grid-cols-2 gap-2">
          <SheetButton tone="quiet" onClick={onClose} disabled={step.isPending}>Not yet</SheetButton>
          <SheetButton onClick={() => void markSent()} disabled={step.isPending || !upiRefOk(upiRef)}>{step.isPending ? 'Saving…' : 'Yes, paid'}</SheetButton>
        </div>
        <button type="button" onClick={() => setStage('pay')} disabled={step.isPending} className="h-11 w-full text-[13px] font-bold text-[var(--navy)]">
          {mobile ? 'Show the steps again' : 'Back to the QR code'}
        </button>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} label={`Pay ${payeeName}`} locked={step.isPending}>
      {!payment && !error && (
        <>
          <SheetTitle sub="Getting their payment details…">Pay {payeeName} {rupees}</SheetTitle>
          <div className="flex justify-center py-8"><LogoSpinner size={32} /></div>
        </>
      )}
      {error && <p className="px-1 py-6 text-center text-[13.5px] text-[var(--muted)]">{error}</p>}
      {payment && (
        <>
          <SheetTitle
            sub={mobile
              ? `Straight to ${payeeName}. CirclePact never holds the money.`
              : "Send it in your UPI app, then tap I've paid. CirclePact never holds the money."}
          >
            Pay {payeeName} {rupees}
          </SheetTitle>
          {mobile ? (
            <PayByHand
              upiId={payment.upi_id}
              name={payeeName}
              rupees={rupees}
              note={payment.code}
              qrUri={uri}
              qrName={`circlepact-pay-${payment.amount}.png`}
              masked
              onPaid={() => setStage('ask')}
              onBack={() => setStage('ask')}
            />
          ) : (
            <>
              <div className="mx-auto rounded-[20px] border border-[var(--hairline)] bg-white p-3">
                <CircleQR url={uri} size={176} label={`UPI QR to pay ${payeeName} ${rupees}`} />
                <p className="mt-2 text-center text-[12.5px] text-[var(--muted)]">Scan with any UPI app</p>
              </div>
              <dl className="divide-y divide-[#ECEEF2] rounded-[20px] border border-[var(--hairline)] bg-white">
                <Row
                  label="UPI ID"
                  value={shown ? payment.upi_id : maskUpiId(payment.upi_id)}
                  onCopy={() => copy(payment.upi_id, 'UPI ID')}
                  shown={shown}
                  onShow={() => setShown((was) => !was)}
                />
                <Row label="Payment note, so they can match it" value={payment.code} onCopy={() => copy(payment.code, 'Note')} />
              </dl>
              <SheetButton onClick={() => setStage('ask')}>I&apos;ve paid</SheetButton>
            </>
          )}
        </>
      )}
    </Sheet>
  )
}

function Row({ label, value, onCopy, shown, onShow }: { label: string; value: string; onCopy: () => void; shown?: boolean; onShow?: () => void }) {
  const button = 'flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)]'
  return (
    <div className="flex min-h-[62px] items-center gap-0.5 pl-4 pr-2">
      <div className="min-w-0 flex-1">
        <dt className="text-[12.5px] text-[var(--muted)]">{label}</dt>
        <dd className={`text-[14px] font-bold ${shown ? 'break-all' : 'truncate'}`}>{value}</dd>
      </div>
      {onShow && (
        <button type="button" onClick={onShow} aria-label={shown ? `Hide ${label}` : `Show ${label}`} className={button}>
          {shown ? <EyeOff className="size-[18px]" strokeWidth={2} aria-hidden="true" /> : <Eye className="size-[18px]" strokeWidth={2} aria-hidden="true" />}
        </button>
      )}
      <button type="button" onClick={onCopy} aria-label={`Copy ${label}`} className={button}>
        <Copy className="size-[18px]" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
