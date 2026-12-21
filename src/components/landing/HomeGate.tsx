'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import Landing from '@/components/landing/Landing'
import { hasSession } from '@/services/api'
import type { OpenCircle } from '@/lib/openCircles'
import { HIDE_ID } from '@/lib/landingGate'

function reveal() {
  document.getElementById(HIDE_ID)?.remove()
}

/**
 * The home page. The landing page is always in the HTML (it used to render nothing until
 * the app had checked the session, so the server sent an empty page). Signed in: straight
 * to the feed. Not signed in after all (an old session): the landing page appears.
 */
export default function HomeGate({ circles }: { circles: OpenCircle[] }) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const isInitialized = useAuthStore((state) => state.isInitialized)

  useEffect(() => {
    if (user) {
      router.replace('/feed')
      return
    }
    let maybe = false
    try {
      maybe = hasSession()
    } catch {
      maybe = false
    }
    if (!maybe || isInitialized) reveal()
  }, [isInitialized, user, router])

  // Never leave the page hidden if the session check stalls.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!useAuthStore.getState().user) reveal()
    }, 8000)
    return () => window.clearTimeout(t)
  }, [])

  return (
    <div id="cp-landing">
      <Landing circles={circles} />
    </div>
  )
}
