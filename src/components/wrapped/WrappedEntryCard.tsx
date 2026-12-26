'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

/** Profile: "Your 2026" from 28 Dec to the end of January (the Home banner can be hidden; this stays). */
export default function WrappedEntryCard() {
  const now = new Date()
  const open = (now.getMonth() === 11 && now.getDate() >= 28) || now.getMonth() === 0
  if (!open) return null
  const year = now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1
  return (
    <Link href="/wrapped" className="flex min-h-[52px] items-center gap-3 rounded-[16px] bg-[#17181D] px-4 py-3 text-white">
      <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#FFE08A]">Wrapped</span>
      <span className="flex-1 text-[13.5px] font-extrabold">Your {year}</span>
      <ChevronRight className="size-5 text-white/70" aria-hidden="true" />
    </Link>
  )
}
