'use client'

import { useId } from 'react'
import { UPI_REF_DIGITS, upiRefDigits, upiRefOk } from '@/lib/upi'

/**
 * The UPI reference number, for whoever says they paid. Always optional: it helps the other person
 * find the payment, and we can't check it with a bank. Empty is fine; half a number isn't
 * (`upiRefOk`), so the button beside it should wait for the rest.
 */
export default function UpiRefField({ value, onChange, name, disabled }: { value: string; onChange: (value: string) => void; /** Who will look for it. */ name: string; disabled?: boolean }) {
  const id = useId()
  const digits = upiRefDigits(value)
  const short = !upiRefOk(value)
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-bold text-[var(--ink)]">
        UPI reference number <span className="font-medium text-[var(--muted)]">(optional)</span>
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^\d ]/g, '').slice(0, 20))}
        disabled={disabled}
        inputMode="numeric"
        autoComplete="off"
        placeholder="12 digits"
        aria-describedby={`${id}-hint`}
        aria-invalid={short || undefined}
        className="mt-1.5 h-12 w-full rounded-[14px] border border-[var(--edge-btn)] bg-white px-3.5 text-[16px] tabular-nums tracking-[0.02em] text-[var(--ink)] outline-none focus:border-[var(--navy)] disabled:opacity-60"
      />
      <p id={`${id}-hint`} className={`mt-1.5 text-[12.5px] leading-snug ${short ? 'font-semibold text-[#B3261E]' : 'text-[var(--muted)]'}`}>
        {short ? `That's ${digits.length} digits. It has ${UPI_REF_DIGITS}, or leave it empty.` : `It's in the payment's details in your UPI app. It helps ${name} find the payment.`}
      </p>
    </div>
  )
}
