'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Eye, EyeOff, QrCode } from 'lucide-react'
import toast from 'react-hot-toast'
import { SheetButton } from '@/components/ui/Sheet'
import { copyText } from '@/lib/circleInvite'
import { IPHONE_UPI_APPS, isIphone, maskUpiId, saveUpiQr } from '@/lib/upi'

/**
 * How one person pays another on a phone: copy the UPI ID, paste it in the UPI app, come back.
 *
 * There is no "open the app with the amount filled in" button, on purpose. UPI apps have to refuse a
 * payment to a person that starts from a link (NPCI circular OC-76A), and say "You've exceeded the
 * bank limit" (seen on 27 Dec 2026, ₹9, Google Pay). On an iPhone the same link can open WhatsApp.
 * The iPhone buttons below only open the app: nothing about the payment goes with them.
 */
export default function PayByHand({ upiId, name, rupees, note, qrUri, qrName, masked = false, onPaid, onBack }: {
  upiId: string
  /** First name of the person being paid. */
  name: string
  /** "₹9" */
  rupees: string
  /** The code that helps them match it. */
  note?: string | null
  qrUri: string
  qrName: string
  /** Hide most of the UPI ID until it's asked for: it is often a phone number. */
  masked?: boolean
  /** "I've paid". */
  onPaid: () => void
  /** They copied the ID, left for their UPI app and are back. */
  onBack: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [shown, setShown] = useState(!masked)
  const [iphone, setIphone] = useState(false)
  useEffect(() => setIphone(isIphone()), [])

  const back = useRef(onBack)
  useEffect(() => {
    back.current = onBack
  })
  useEffect(() => {
    if (!copied) return
    let left = false
    const seen = () => {
      if (document.visibilityState === 'hidden') left = true
      else if (left) back.current()
    }
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [copied])

  const copyId = async () => {
    if (await copyText(upiId)) {
      setCopied(true)
      toast.success('UPI ID copied')
    } else {
      setShown(true)
      toast.error("Couldn't copy it. Press and hold the UPI ID to copy.")
    }
  }

  const saveQr = async () => {
    try {
      const how = await saveUpiQr(qrUri, qrName)
      if (how === 'saved') toast.success('QR saved. Pick it from your gallery in the UPI app.')
    } catch {
      toast.error("Couldn't save the QR. Copy the UPI ID instead.")
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="divide-y divide-[#ECEEF2] rounded-[20px] border border-[var(--hairline)] bg-white">
        <Step n={1} done={copied} title={`Copy ${name}'s UPI ID`}>
          <div className="flex items-center gap-1">
            <span className={`min-w-0 flex-1 text-[13.5px] font-semibold text-[var(--ink)] ${shown ? 'select-all break-all' : 'truncate'}`}>{shown ? upiId : maskUpiId(upiId)}</span>
            {masked && (
              <button type="button" onClick={() => setShown((was) => !was)} aria-label={shown ? 'Hide UPI ID' : 'Show UPI ID'} className="-my-2 flex size-11 shrink-0 items-center justify-center text-[var(--ink)]">
                {shown ? <EyeOff className="size-[18px]" strokeWidth={2} aria-hidden="true" /> : <Eye className="size-[18px]" strokeWidth={2} aria-hidden="true" />}
              </button>
            )}
          </div>
        </Step>
        <Step n={2} title={iphone ? 'Open your UPI app' : 'Open Google Pay, PhonePe or any UPI app'}>
          {iphone && (
            <div className="mt-1.5 flex flex-wrap gap-2">
              {IPHONE_UPI_APPS.map((app) => (
                <a key={app.name} href={app.open} className="flex h-11 items-center rounded-full border border-[var(--edge-btn)] px-3.5 text-[13px] font-semibold text-[var(--ink)]">
                  {app.name}
                </a>
              ))}
            </div>
          )}
        </Step>
        <Step n={3} title={`Pay to UPI ID: paste it and enter ${rupees}`}>
          {note && <span className="block text-[12.5px] leading-snug text-[var(--muted)]">Add {note} as the note if you can, so {name} can match it.</span>}
        </Step>
      </ol>
      <p className="px-1 text-[12.5px] leading-snug text-[var(--muted)]">UPI doesn&apos;t let a website start a payment to a person, so this part is by hand.</p>
      <div className="flex flex-col gap-2">
        <SheetButton tone={copied ? 'quiet' : 'primary'} onClick={() => void copyId()}>
          {copied ? <Check className="size-[18px]" strokeWidth={2.4} aria-hidden="true" /> : <Copy className="size-[18px]" strokeWidth={2} aria-hidden="true" />}
          {copied ? 'Copied. Copy again' : 'Copy UPI ID'}
        </SheetButton>
        <SheetButton tone={copied ? 'primary' : 'quiet'} onClick={onPaid}>I&apos;ve paid {rupees}</SheetButton>
        <button type="button" onClick={() => void saveQr()} className="flex h-11 w-full items-center justify-center gap-1.5 text-[13px] font-bold text-[var(--navy)]">
          <QrCode className="size-4" strokeWidth={2} aria-hidden="true" />
          Or save a QR to pick in your UPI app
        </button>
      </div>
    </div>
  )
}

function Step({ n, title, done = false, children }: { n: number; title: string; done?: boolean; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3 px-3.5 py-3">
      <span className={`mt-px flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${done ? 'bg-[var(--navy)] text-white' : 'bg-[#E9EEF8] text-[var(--navy)]'}`}>
        {done ? <Check className="size-3.5" strokeWidth={3} aria-label="Done" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-bold leading-6 text-[var(--ink)]">{title}</p>
        {children}
      </div>
    </li>
  )
}
