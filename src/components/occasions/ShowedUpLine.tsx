'use client'

import { useQuery } from '@tanstack/react-query'
import { occasionService } from '@/services/api'
import { retryTransient } from '@/lib/transient'

/**
 * "4 of 6 showed up on Day 12" on an Everyone pact people are doing together,
 * with one small bar per day (the last 14). Counts only, never names.
 */
export default function ShowedUpLine({ pactId, enabled }: { pactId: number; enabled: boolean }) {
  const { data } = useQuery({
    queryKey: ['showed-up', pactId],
    queryFn: () => occasionService.showedUp(pactId),
    enabled: enabled && pactId > 0,
    staleTime: 60_000,
    retry: retryTransient(1),
  })
  if (!data || data.people < 2 || data.day < 1) return null

  // Before anyone posts today, yesterday's count says more than "0 of 6".
  const showYesterday = data.today === 0 && data.day > 1
  const day = showYesterday ? data.day - 1 : data.day
  const count = showYesterday ? data.days[data.day - 2] ?? 0 : data.today
  const recent = data.days.slice(-14)
  const max = Math.max(data.people, 1)

  return (
    <div className="mt-1.5 flex items-center gap-2.5" aria-label={`${count} of ${data.people} showed up on Day ${day}`}>
      <span className="flex h-5 items-end gap-[2px]" aria-hidden="true">
        {recent.map((n, i) => (
          <i
            key={i}
            className="block w-[4px] rounded-[1px]"
            style={{ height: `${Math.max(3, Math.round((n / max) * 20))}px`, background: i === recent.length - 1 && !showYesterday ? 'var(--navy)' : '#B9C3E6' }}
          />
        ))}
      </span>
      <span className="text-[12.5px] font-bold text-[var(--ink)]">
        {count} of {data.people} showed up on Day {day}
      </span>
    </div>
  )
}
