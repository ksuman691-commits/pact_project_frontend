'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Clock, Copy } from 'lucide-react'
import toast from 'react-hot-toast'
import UpiRefField from '@/components/tips/UpiRefField'
import { CircleQR } from '@/components/CircleQR'
import Sheet from '@/components/ui/Sheet'
import { toErrorMessage } from '@/lib/errorMessages'
import { buildUpiUri, isLikelyMobile, upiRefDigits, upiRefOk } from '@/lib/upi'
import { claimTip, startTip, type PublicTipInfo, type TipRecord } from '@/lib/api/tips'

// A tip is a small thank-you. The server rejects anything above ₹9.
const AMOUNTS = [1, 5, 9]
const DEFAULT_TIP = 5
const INK = '#20232B'
const MUTED = '#5F6572'
const NAVY = '#243B70'

type Stage = 'pick' | 'confirm' | 'waiting'

interface TipSheetProps {
  open: boolean
  onClose: () => void
  tip: PublicTipInfo
  /** Shown to the payer and in the UPI note, e.g. the pact title. */
  context?: string | null
  pactId?: number | null
  creatorName: string
  creatorAvatarUrl?: string | null
  /** Called once the tipper says they sent it (e.g. to attach the tip to an ask-to-watch). */
  onClaimed?: (tip: TipRecord) => void
  /** Paying a set price (e.g. ₹21 to watch a private pact): no amount choice. */
  fixedAmount?: number | null
}

/**
 * Tip a creator straight to their UPI. CirclePact never touches the money, so
 * each tip gets a code (CP-XXXX) that rides in the UPI note. After paying, the
 * tipper says "I sent it" and the creator confirms once it shows in their UPI
 * app. Only confirmed tips count anywhere public.
 */
export default function TipSheet({ open, onClose, tip, context, pactId, creatorName, creatorAvatarUrl, onClaimed, fixedAmount = null }: TipSheetProps) {
  const [amount, setAmount] = useState<number | null>(fixedAmount ?? DEFAULT_TIP)
  const [blocked, setBlocked] = useState<string | null>(null)
  const amountRef = useRef<number | null>(fixedAmount ?? DEFAULT_TIP)
  amountRef.current = amount
  const [stage, setStage] = useState<Stage>('pick')
  const [record, setRecord] = useState<TipRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [upiRef, setUpiRef] = useState('')
  const [copied, setCopied] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)

  useEffect(() => setMobile(isLikelyMobile()), [])

  // A fresh code each time the sheet opens.
  useEffect(() => {
    if (!open) {
      setStage('pick')
      setRecord(null)
      setBlocked(null)
      setUpiRef('')
      return
    }
    let cancelled = false
    startTip({ creator_id: tip.user_id, pact_id: pactId ?? null, amount: fixedAmount ?? amountRef.current })
      .then((created) => {
        if (!cancelled) setRecord(created)
      })
      .catch((error: any) => {
        // Already tipped today: say so instead of showing a QR that would not be counted.
        if (!cancelled && error?.response?.status === 409) {
          setBlocked(error?.response?.data?.detail || "You've already sent a tip today. Come back tomorrow.")
        }
        // Any other failure: the QR still works without a code; the creator just can't match it as easily.
      })
    return () => {
      cancelled = true
    }
  }, [open, tip.user_id, pactId, fixedAmount])

  const firstName = creatorName.split(' ')[0] || creatorName
  const code = record?.code
  const note = code ? `${code} tip${context ? ` for ${context}` : ''}` : `CirclePact tip${context ? ` for ${context}` : ''}`
  const uri = useMemo(() => buildUpiUri({ upiId: tip.upi_id, payeeName: tip.payee_name, note, amount }), [tip.upi_id, tip.payee_name, note, amount])

  if (!open) return null

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(tip.upi_id)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error('Could not copy the UPI ID')
    }
  }

  const claim = async () => {
    if (!record) {
      setStage('waiting')
      return
    }
    setBusy(true)
    try {
      const claimed = await claimTip(record.id, amount, upiRefDigits(upiRef))
      setRecord(claimed)
      onClaimed?.(claimed)
      setStage('waiting')
    } catch (error) {
      toast.error(toErrorMessage(error, "Couldn't send that to " + firstName + '. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} label={fixedAmount ? `Pay ${firstName} to watch` : `Tip ${firstName}`}>
      <div>
        <div className="flex items-start gap-3 px-1">
          <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-[16px] font-extrabold" style={{ background: '#E9EEF8', color: NAVY }}>
            {creatorAvatarUrl && !avatarFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={creatorAvatarUrl} alt="" onError={() => setAvatarFailed(true)} className="size-full object-cover" />
            ) : (
              firstName.charAt(0).toUpperCase()
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[17px] font-extrabold leading-tight tracking-[-0.0125em]" style={{ color: INK }}>{fixedAmount ? `₹${fixedAmount} to watch` : `Tip ${firstName}`}</div>
            <div className="mt-1 text-[13px] leading-snug" style={{ color: MUTED }}>{fixedAmount ? (context ? `for ${context}` : `Straight to ${firstName}'s UPI`) : `A tip is a gift. It goes straight to ${firstName} and unlocks nothing.`}</div>
          </div>
        </div>

        {stage === 'pick' && blocked && (
          <>
            <div className="mt-5 rounded-[16px] px-4 py-3 text-[13px] leading-snug" style={{ background: '#F5F7FD', color: INK }}>{blocked}</div>
            <button type="button" onClick={onClose} className="mt-4 h-[52px] w-full rounded-full text-[14.5px] font-bold" style={{ background: NAVY, color: '#FFFFFF' }}>
              Done
            </button>
          </>
        )}

        {stage === 'pick' && !blocked && (
          <>
            {fixedAmount ? (
              <div className="mt-4 rounded-[16px] px-4 py-3 text-[12.5px] leading-snug" style={{ background: '#F5F7FD', color: MUTED }}>
                Pay <span className="font-extrabold" style={{ color: INK }}>₹{fixedAmount}</span> to {firstName}, then tap <span className="font-extrabold" style={{ color: INK }}>I sent it</span>. {firstName} lets you in once it arrives.
              </div>
            ) : (
            <div className="mt-4 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Tip amount">
              {AMOUNTS.map((value) => {
                const active = amount === value
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setAmount(value)}
                    className="h-[60px] rounded-[18px] text-[17px] tracking-[-0.01em] font-extrabold"
                    style={active ? { background: NAVY, color: '#FFFFFF', border: `0.5px solid ${NAVY}` } : { background: '#FFFFFF', color: INK, border: '0.5px solid var(--hairline)' }}
                  >
                    ₹{value}
                  </button>
                )
              })}
            </div>
            )}

            <div className="mt-4 flex items-center gap-4 rounded-[20px] bg-white p-3" style={{ border: '0.5px solid var(--hairline)' }}>
              <div className="shrink-0 rounded-[12px] bg-white p-1.5">
                <CircleQR url={uri} size={mobile ? 104 : 148} label={`UPI QR code to tip ${firstName}`} />
              </div>
              <div className="min-w-0 text-[12.5px] leading-snug" style={{ color: MUTED }}>
                <span className="block text-[13px] font-extrabold" style={{ color: INK }}>{mobile ? 'Or scan from another phone' : 'Scan with any UPI app'}</span>
                {code ? (
                  <>
                    The payment note says <span className="font-extrabold" style={{ color: INK }}>{code}</span>, so {firstName} can match it.
                  </>
                ) : (
                  'GPay, PhonePe, Paytm or BHIM.'
                )}
              </div>
            </div>

            {mobile ? (
              <a
                href={uri}
                onClick={() => window.setTimeout(() => setStage('confirm'), 600)}
                className="mt-4 flex h-[52px] w-full items-center justify-center rounded-full text-[14.5px] font-bold"
                style={{ background: NAVY, color: '#FFFFFF' }}
              >
                {amount ? `Pay ₹${amount} with UPI app` : 'Pay with UPI app'}
              </a>
            ) : (
              <button type="button" onClick={() => setStage('confirm')} className="mt-4 h-[52px] w-full rounded-full text-[14.5px] font-bold" style={{ background: NAVY, color: '#FFFFFF' }}>
                I&apos;ve paid
              </button>
            )}

            <button type="button" onClick={() => void copyId()} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full text-[13px] font-bold" style={{ background: '#ECEEF2', color: INK }}>
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? 'Copied' : tip.upi_id}
            </button>
            {mobile && (
              <button type="button" onClick={() => setStage('confirm')} className="mt-1 h-11 w-full text-[13px] font-bold" style={{ color: NAVY }}>
                Paid another way? Tell {firstName}
              </button>
            )}
            <div className="mt-2 px-1 text-center text-[12.5px] leading-snug" style={{ color: MUTED }}>
              One-time payment, nothing renews. Goes straight to {firstName}&apos;s UPI. CirclePact never sees the money.{fixedAmount ? ' Sort out any problem with the payment directly with ' + firstName + '.' : ' One tip a day per person. Tips are never refunded.'}
            </div>
          </>
        )}

        {stage === 'confirm' && (
          <>
            <div className="mt-5 text-[16px] font-extrabold" style={{ color: INK }}>{fixedAmount ? 'Did your payment go through?' : 'Did your tip go through?'}</div>
            <div className="mt-1 text-[13px] leading-snug" style={{ color: MUTED }}>
              Check your UPI app. We&apos;ll ask {firstName} to confirm it arrived{code ? ` (${code})` : ''}.
            </div>
            <div className="mt-4"><UpiRefField value={upiRef} onChange={setUpiRef} name={firstName} disabled={busy} /></div>
            <button type="button" onClick={() => void claim()} disabled={busy || !upiRefOk(upiRef)} className="mt-5 h-[52px] w-full rounded-full text-[14.5px] font-bold disabled:opacity-60" style={{ background: NAVY, color: '#FFFFFF' }}>
              {busy ? 'Sending…' : amount ? `Yes, I sent ₹${amount}` : 'Yes, I sent it'}
            </button>
            <button type="button" onClick={() => setStage('pick')} className="mt-2 h-12 w-full rounded-full text-[13px] font-bold" style={{ background: '#ECEEF2', color: INK }}>
              Not yet, go back
            </button>
          </>
        )}

        {stage === 'waiting' && (
          <>
            <div className="mt-5 flex items-center gap-3 rounded-[18px] p-4" style={{ background: '#F5F7FD' }}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full" style={{ border: `2px dashed ${NAVY}`, color: NAVY }}>
                <Clock className="size-[18px]" />
              </span>
              <div className="text-[12.5px] leading-snug" style={{ color: MUTED }}>
                <span className="block text-[13.5px] font-extrabold" style={{ color: INK }}>Waiting for {firstName}</span>
                {code ? `Ref ${code}. ` : ''}{fixedAmount ? `Once ${firstName} confirms it arrived, the moments open for you.` : `Once ${firstName} confirms it arrived, you show up as a supporter.`}
              </div>
            </div>
            <button type="button" onClick={onClose} className="mt-4 h-[52px] w-full rounded-full text-[14.5px] font-bold" style={{ background: NAVY, color: '#FFFFFF' }}>
              Done
            </button>
          </>
        )}
      </div>
    </Sheet>
  )
}
