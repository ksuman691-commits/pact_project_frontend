'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth'
import { HIDE_ID } from '@/lib/landingGate'

const reveal = () => document.getElementById(HIDE_ID)?.remove()

/** Signed in: straight to the feed. Not signed in after all (an old session): the landing page appears. */
export default function ToFeed() {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const isInitialized = useAuthStore((state) => state.isInitialized)
  useEffect(() => {
    if (user) router.replace('/feed')
    else if (isInitialized) reveal()
  }, [isInitialized, user, router])
  // Never leave the page hidden if the session check stalls.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!useAuthStore.getState().user) reveal()
    }, 8000)
    return () => window.clearTimeout(t)
  }, [])
  return null
}
