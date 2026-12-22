/** "1h 12m left", "48 min left"; null when it's over or unknown. */
export function leftUntil(iso?: string | null): string | null {
  const left = timeLeft(iso)
  return left && `${left} left`
}

export function timeLeft(iso?: string | null): string | null {
  const ms = iso ? Date.parse(iso) - Date.now() : NaN
  if (!Number.isFinite(ms) || ms <= 0) return null
  const minutes = Math.max(1, Math.floor(ms / 60_000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
