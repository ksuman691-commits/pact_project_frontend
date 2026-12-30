'use client'

import { useQuery } from '@tanstack/react-query'
import { occasionService } from '@/services/api'
import { retryTransient } from '@/lib/transient'
import { perOf } from '@/lib/pactWhen'

/**
 * "4 of 6 showed up on Day 12" on an Everyone pact people are doing together,
 * with one small bar per day, or week (the last 14). Counts only, never names.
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

  // One count per day, or per week or month on a weekly or monthly pact.
  const per = data.weeks?.length ? perOf(data) : false
  const counts = per ? (data.weeks as number[]) : data.days
  const now = counts.length
  // Before anyone posts today (or this week), the last one's count says more than "0 of 6".
  const showYesterday = (counts[now - 1] ?? 0) === 0 && now > 1
  const at = showYesterday ? now - 1 : now
  const count = counts[at - 1] ?? 0
  const line = `${count} of ${data.people} showed up ${per ? `in ${per === 'month' ? 'Month' : 'Week'} ${at}` : `on Day ${at}`}`
  const recent = counts.slice(-14)
  const max = Math.max(data.people, 1)

  return (
    <div className="mt-1.5 flex items-center gap-2.5" aria-label={line}>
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
        {line}
      </span>
    </div>
  )
}
