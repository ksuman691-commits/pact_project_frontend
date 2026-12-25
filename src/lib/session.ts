/**
 * Whether someone may be signed in on this browser: old tokens, or the mark a cookie session
 * leaves. Kept apart from services/api.ts so the public pages can ask without loading the app.
 */
export function mayBeSignedIn(): boolean {
  try {
    return Boolean(localStorage.getItem('access_token') || localStorage.getItem('refresh_token') || localStorage.getItem('cp:session'))
  } catch {
    return false
  }
}
