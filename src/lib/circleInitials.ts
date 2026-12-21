/**
 * Letters for a circle with no photo or emoji: the first letters of the first two words
 * that start with a letter. "21-day Wellness Challenge" gives "WC", not "2W" (which reads
 * like a week count). `max` picks how many letters fit (1 for a small tile).
 */
export function circleInitials(name: string | null | undefined, max = 2): string {
  const words = String(name || '')
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))
  return (
    words
      .slice(0, max)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  )
}
