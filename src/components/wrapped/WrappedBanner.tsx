'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { wrappedService } from '@/lib/wrapped'

/** 28 Dec – 15 Jan, on Home above the Today card. */
export function wrappedWindowOpen(now = new Date()): boolean {
  return (now.getMonth() === 11 && now.getDate() >= 28) || (now.getMonth() === 0 && now.getDate() <= 15)
}

const hiddenKey = (year: number) => `cp:wrapped-hidden:${year}`

export default function WrappedBanner() {
  const open = wrappedWindowOpen()
  const { data } = useQuery({ queryKey: ['wrapped', 'current'], queryFn: () => wrappedService.get(), enabled: open, staleTime: 10 * 60 * 1000, retry: 1 })
  const [hidden, setHidden] = useState(() => {
    try {
      const now = new Date()
      return typeof window !== 'undefined' && window.localStorage.getItem(hiddenKey(now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1)) === '1'
    } catch {
      return false
    }
  })
  if (!open || hidden || !data || data.empty || !data.banner) return null

  return (
    <div className="relative mb-3">
      <Link href="/wrapped" className="cp-inline block overflow-hidden rounded-[24px] bg-[#17181D] p-[18px] text-white [--cp-r:24px]" aria-label={`Your ${data.year} on CirclePact is ready. Watch it`}>
        <div className="absolute right-14 top-5 grid w-[120px] grid-cols-[repeat(14,minmax(0,1fr))] gap-1 opacity-90" aria-hidden="true">
          {Array.from((data.calendar || '').slice(-42)).map((c, i) => (
            <i key={i} className="block h-[7px] rounded-[4px]" style={{ background: c === 'p' ? '#FFE08A' : c === 'r' ? '#E5363B' : '#3A3B42' }} />
          ))}
        </div>
        <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#FFE08A]">Wrapped</div>
        <div className="mt-7 text-[20px] font-extrabold leading-[1.1] tracking-[-0.015em]">Your {data.year} on CirclePact is ready</div>
        <div className="mt-1.5 text-[13px] text-[#C9C8CF]">
          {data.days_shown_up} {data.days_shown_up === 1 ? 'day' : 'days'} you showed up.
        </div>
        <span className="mt-3.5 inline-flex h-10 items-center rounded-full bg-[#FFE08A] px-[18px] text-[13.5px] font-extrabold text-[#17181D]">Watch it</span>
      </Link>
      <button
        type="button"
        aria-label="Hide Wrapped (it stays in your profile)"
        onClick={() => {
          try {
            window.localStorage.setItem(hiddenKey(data.year), '1')
          } catch {
            // Private mode: hide for now only.
          }
          setHidden(true)
        }}
        className="absolute right-1 top-1 flex size-11 items-center justify-center text-white/70"
      >
        <X className="size-4" strokeWidth={2.6} />
      </button>
    </div>
  )
}
