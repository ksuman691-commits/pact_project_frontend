'use client'

import { useState } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'

const button = 'flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[14.5px] font-semibold text-white transition hover:bg-[var(--navy-hover)]'

/** Shown instead of Google's button inside Instagram's (or another app's) own browser, with the way out. */
export default function OpenInBrowser({ app }: { app: string }) {
  const [copied, setCopied] = useState(false)
  const android = /Android/.test(navigator.userAgent)
  const { host, pathname, search, href } = window.location
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href)
      setCopied(true)
      toast.success('Link copied')
    } catch {
      toast.error("Couldn't copy. Use the ••• menu instead.")
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] leading-snug text-[var(--ink)]">
        <b>Open this page in {android ? 'Chrome' : 'Safari'} to continue.</b> Google doesn&apos;t allow signing in inside {app === 'this app' ? 'another app' : app}.
      </p>
      {android ? (
        <a href={`intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;end`} className={button}>
          <ExternalLink className="size-[18px]" aria-hidden="true" />
          Open in Chrome
        </a>
      ) : (
        <button type="button" onClick={() => void copy()} className={button}>
          <Copy className="size-[18px]" aria-hidden="true" />
          {copied ? 'Copied. Now paste it in Safari' : 'Copy link'}
        </button>
      )}
      <p className="text-center text-[12.5px] leading-snug text-[var(--muted)]">
        {android ? 'Nothing happened? ' : 'Or tap '}
        {android ? 'Tap ' : ''}<b className="text-[var(--ink)]">•••</b> at the top, then <b className="text-[var(--ink)]">Open in {android ? 'browser' : 'external browser'}</b>.
      </p>
    </div>
  )
}
