/**
 * The address every shared link uses: circlepact.com, whichever address the app happens
 * to be open on. People who installed the app from an older address (such as
 * pact-project-frontend.vercel.app) would otherwise send that address to friends.
 * Local development and Vercel preview builds keep their own address so their links work.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://circlepact.com').replace(/\/+$/, '')

export function shareOrigin(): string {
  if (typeof window === 'undefined') return SITE_URL
  const host = window.location.hostname
  const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost')
  if (local || process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview') return window.location.origin
  return SITE_URL
}

/** A full link to a path on the site, for sharing: shareUrl('/circles/7'). */
export function shareUrl(path: string): string {
  return `${shareOrigin()}${path.startsWith('/') ? path : `/${path}`}`
}

/** Addresses the app used to live at. They still open it, but storage refuses videos sent from them. */
const OLD_HOSTS = new Set(['pact-project-frontend.vercel.app'])

/** The new address without https://, for people to read: circlepact.com. */
export const SITE_HOST = new URL(SITE_URL).host

/** True when the app is open on an address it has moved away from. Never on previews or a local copy. */
export function onOldAddress(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  return OLD_HOSTS.has(host) && host !== new URL(SITE_URL).hostname
}
