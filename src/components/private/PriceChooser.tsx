'use client'

import { useState } from 'react'

const INK = '#20232B'
const MUTED = '#5F6572'
const NAVY = '#243B70'
const LINE = '#CDD1D8'
const PRESETS = [21, 51, 101]

function chip(on: boolean): React.CSSProperties {
  return on ? { background: NAVY, color: '#FFFFFF', border: `0.5px solid ${NAVY}` } : { background: '#FFFFFF', color: INK, border: `0.5px solid ${LINE}` }
}

/**
 * Price to watch a private pact, paid over UPI. There is no "free" lock: if a
 * pact's moments are free they're simply open. The creator lets each buyer in
 * after checking the payment arrived (no automatic access since 22 Nov).
 * Reads on white and on the pale blue "Paid moments" card in New pact. It had a white-text
 * version for that card, which could hardly be read once the card went pale (26 Dec 2026).
 */
export default function PriceChooser({
  price,
  onPrice,
  disabled = false,
  lockPrice = false,
}: {
  price: number | null
  onPrice: (price: number | null) => void
  disabled?: boolean
  /** The price can't change (people have paid). */
  lockPrice?: boolean
}) {
  const custom = price != null && !PRESETS.includes(price)
  const [editing, setEditing] = useState(custom)
  const [draft, setDraft] = useState(custom ? String(price) : '')

  return (
    <div>
      <div className="text-[12px] font-extrabold tracking-[0.08em]" style={{ color: MUTED }}>PRICE TO WATCH</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map((value) => (
          <button key={value} type="button" disabled={disabled || lockPrice} onClick={() => { setEditing(false); onPrice(value) }} className="h-10 rounded-full px-4 text-[12.5px] font-bold disabled:opacity-50" style={chip(price === value && !editing)}>
            ₹{value}
          </button>
        ))}
        {editing ? (
          <label className="flex h-10 items-center rounded-full px-3 text-[12.5px] font-bold focus-within:shadow-[inset_0_0_0_1.5px_var(--navy)]" style={{ background: '#FFFFFF', border: `0.5px solid ${INK}`, color: INK }}>
            ₹
            <input
              autoFocus
              inputMode="numeric"
              value={draft}
              disabled={disabled}
              aria-label="Your price in rupees"
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '').slice(0, 5)
                setDraft(digits)
                const value = Number(digits)
                onPrice(value >= 1 ? value : null)
              }}
              className="w-14 bg-transparent pl-0.5 outline-none focus-visible:outline-none"
              placeholder="99"
            />
          </label>
        ) : (
          <button type="button" disabled={disabled || lockPrice} onClick={() => setEditing(true)} className="h-10 rounded-full px-4 text-[12.5px] font-bold disabled:opacity-50" style={chip(custom)}>
            {custom ? `₹${price}` : 'Your price'}
          </button>
        )}
      </div>
      <div className="mt-1.5 text-[12.5px] leading-snug" style={{ color: MUTED }}>
        {lockPrice ? `The price stays ₹${price} because people have already paid.` : price == null ? 'Pick a price. Free moments don’t need a lock: switch Private off and everyone who sees the pact watches.' : `People pay ₹${price} to your UPI, then you let them in.`}
      </div>

    </div>
  )
}
