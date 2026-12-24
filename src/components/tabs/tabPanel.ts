'use client'

import { createContext, useContext } from 'react'
import { usePathname, useSearchParams, type ReadonlyURLSearchParams } from 'next/navigation'
import type { TabHref } from '@/lib/tabGlide'

/** Which tab a page is, and whether it's the open one (false while it only peeks in during a swipe). */
export const TabPanelContext = createContext<{ href: TabHref | null; open: boolean }>({ href: null, open: true })

/** True when this page is the open tab. Pages outside the deck always are. */
export function useTabIsOpen(): boolean {
  return useContext(TabPanelContext).open
}

const NONE = new URLSearchParams() as unknown as ReadonlyURLSearchParams

/**
 * The address's ?params, but only when the address is this tab's own. Two tabs are on screen
 * during a swipe, and both use ?created=, so Home must not act on one meant for Dares.
 */
export function useTabSearchParams(): ReadonlyURLSearchParams {
  const { href } = useContext(TabPanelContext)
  const pathname = usePathname()
  const params = useSearchParams()
  return href === null || pathname === href ? params : NONE
}
