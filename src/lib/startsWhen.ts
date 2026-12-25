import { pactLocalToday } from '@/lib/pactCompletionState'

/** "tomorrow" or "1 Jan" for a pact that hasn't started yet, in its own time zone; null once it has. */
export function startsWhen(pact: any, now = new Date()): string | null {
  const start = String(pact?.start_date || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null
  let today: string
  try {
    today = pactLocalToday(pact, now)
  } catch {
    today = now.toLocaleDateString('en-CA')
  }
  if (start <= today) return null
  const at = Date.parse(`${start}T00:00:00Z`)
  if (Math.round((at - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) === 1) return 'tomorrow'
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}
