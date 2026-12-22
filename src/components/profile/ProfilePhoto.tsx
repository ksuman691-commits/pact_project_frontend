'use client'

import { useState } from 'react'
import { photoAtSize } from '@/lib/photoUrl'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/** A person's photo filling its (relative, round) parent, or their initials. */
export default function ProfilePhoto({ name, url }: { name: string; url?: string | null }) {
  // The sharper size first, then the link as we got it, then initials.
  return <Photo key={url || 'none'} name={name} sources={url ? Array.from(new Set([photoAtSize(url, 400), url])) : []} />
}

function Photo({ name, sources }: { name: string; sources: string[] }) {
  const [failed, setFailed] = useState(0)
  const src = sources[failed]
  if (!src) return <>{initials(name) || '?'}</>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" draggable={false} onError={() => setFailed((n) => n + 1)} className="absolute inset-0 size-full object-cover" />
  )
}
