/**
 * The Android app people download from the site (public/downloads/CirclePact.apk).
 * It opens www.circlepact.com full screen, so changes to the site reach it by themselves:
 * a new file is only needed when the app itself changes (its name, icon or address).
 *
 * For a new file: same package (com.circlepact.app), same signing key, higher version
 * code. Replace the .apk and change the numbers here. The key's fingerprint is in
 * public/.well-known/assetlinks.json; without it Chrome shows the address bar.
 */
export const ANDROID_APP = {
  file: '/downloads/CirclePact.apk',
  version: '1.0',
  size: '1 MB',
  minAndroid: 'Android 7',
} as const

export type PhoneKind = 'android' | 'ios' | 'desktop'

/** What this browser runs on. iPads say they're Macs, but Macs have no touch screen. */
export function phoneKind(): PhoneKind {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)) return 'ios'
  return /Android/.test(ua) ? 'android' : 'desktop'
}

/** Already open as an app: from the Home Screen, or the Android app. */
export function openAsApp(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}
