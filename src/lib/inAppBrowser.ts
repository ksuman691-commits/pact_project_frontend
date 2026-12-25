import { useSyncExternalStore } from 'react'

const APPS: [RegExp, string][] = [
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB/i, 'Facebook'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Snapchat/i, 'Snapchat'],
  [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'],
  [/\bLine\//i, 'LINE'],
  [/Twitter/i, 'X'],
]

/**
 * The app whose built-in browser this is ("Instagram"), "this app" for one we can't name, or null
 * in a real browser. Google blocks its sign-in in these (error disallowed_useragent).
 */
export function inAppBrowser(ua: string): string | null {
  const known = APPS.find(([pattern]) => pattern.test(ua))
  if (known) return known[1]
  // Android marks an embedded browser with "; wv)".
  return /Android/.test(ua) && /; wv\)/.test(ua) ? 'this app' : null
}

const never = () => () => undefined
export const useInAppBrowser = () => useSyncExternalStore(never, () => inAppBrowser(navigator.userAgent), () => null)
