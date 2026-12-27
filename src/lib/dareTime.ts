import { parseApiDate } from '@/lib/dareCountdown'

/** "now", "5m ago", "3h ago", then the date. */
export function ago(raw?: string | null): string {
  const at = parseApiDate(raw)
  if (!at) return ''
  const minutes = Math.max(0, Math.round((Date.now() - at.getTime()) / 60000))
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
