'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { mayBeSignedIn } from '@/lib/session'
import { HIDE_ID } from '@/lib/landingGate'

const ToFeed = dynamic(() => import('./ToFeed'), { ssr: false })

/**
 * The home page. The landing page is always in the HTML, drawn by the server. Only a browser
 * that may be signed in loads the session check (ToFeed), which goes to the feed or, for an
 * old session, shows this page after all.
 */
export default function HomeGate({ children }: { children: React.ReactNode }) {
  const [check, setCheck] = useState(false)
  useEffect(() => {
    if (mayBeSignedIn()) setCheck(true)
    else document.getElementById(HIDE_ID)?.remove()
  }, [])
  return (
    <div id="cp-landing">
      {check && <ToFeed />}
      {children}
    </div>
  )
}
