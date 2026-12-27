'use client'

import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { useAuthStore } from '@/store/auth'

/**
 * How to close the sheet or viewer a link sits in. A link inside one has to close it first: the
 * Back that removes its history step would otherwise cancel the trip (see closeThenNavigate).
 */
export const OverlayClose = createContext<(() => void) | null>(null)

/** Your own profile is /profile, with the editing controls. */
export function profileHref(username: string, myUsername?: string | null): string {
  return username === myUsername ? '/profile' : `/profile/${encodeURIComponent(username)}`
}

/** Taps on a link: they stay out of the card around it, and close the sheet it's in first. */
export function useProfileTap() {
  const close = useContext(OverlayClose)
  const router = useRouter()
  return (href: string) => (event: React.MouseEvent) => {
    event.stopPropagation()
    // New tab, new window: the browser's own business.
    if (!close || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    closeThenNavigate(close, () => router.push(href))
  }
}

/**
 * Wherever a person's name shows, tapping it opens their profile (owner, 27 Dec 2026). Wrap the
 * photo and the name together when they stand side by side. Without a username it's plain text.
 */
export default function ProfileLink({ username, name, className = '', style, children }: {
  username?: string | null
  /** For screen readers, when the children don't say who it is. */
  name?: string | null
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const myUsername = useAuthStore((state) => state.user?.username)
  const tap = useProfileTap()
  if (!username) return <span className={className} style={style}>{children}</span>
  const href = profileHref(username, myUsername)
  return (
    <Link href={href} onClick={tap(href)} aria-label={name ? `Open ${name}'s profile` : undefined} className={className} style={style}>
      {children}
    </Link>
  )
}
