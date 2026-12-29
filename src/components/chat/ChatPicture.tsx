'use client'

import { useState } from 'react'
import { circleInitials } from '@/lib/circleInitials'
import type { ChatSummary } from '@/services/api'

type Circle = NonNullable<ChatSummary['circle']>

/** The circle's photo, or its emoji or letters. Remembers which link broke, so a fresh one gets its turn. */
function CircleFace({ circle, letters }: { circle: Circle; letters: number }) {
  const [broken, setBroken] = useState<string | null>(null)
  if (circle.photo_url && circle.photo_url !== broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={circle.photo_url} alt="" loading="lazy" onError={() => setBroken(circle.photo_url)} className="size-full object-cover" />
  }
  return <>{circle.icon_emoji || circleInitials(circle.name, letters)}</>
}

/**
 * What tells one chat from another: the pact's newest photo (the one on its card), with the
 * circle's round picture on the corner in a circle pact. With no photo yet, the circle fills
 * the tile, or the pact's letters. The row's text says it all, so this is hidden from screen readers.
 */
export default function ChatPicture({ chat }: { chat: ChatSummary }) {
  const [broken, setBroken] = useState<string | null>(null)
  const photo = chat.photo_url && chat.photo_url !== broken ? chat.photo_url : null
  const video = !photo && chat.video_url && chat.video_url !== broken ? chat.video_url : null
  const circle = chat.circle
  return (
    <span className={`relative size-[52px] shrink-0 ${chat.closed ? 'opacity-70' : ''}`} aria-hidden="true">
      <span className="flex size-full items-center justify-center overflow-hidden rounded-[14px] bg-[#E9EEF8] text-[16px] font-extrabold text-[var(--navy)]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" loading="lazy" onError={() => setBroken(photo)} className="size-full object-cover" />
        ) : video ? (
          <video src={`${video}#t=0.1`} muted playsInline preload="metadata" onError={() => setBroken(video)} className="pointer-events-none size-full object-cover" />
        ) : circle ? (
          <CircleFace circle={circle} letters={2} />
        ) : (
          circleInitials(chat.title)
        )}
      </span>
      {circle && (photo || video) && (
        <span className="absolute -bottom-1 -right-1 flex size-[22px] items-center justify-center overflow-hidden rounded-full bg-[#E9EEF8] text-[10.5px] font-extrabold text-[var(--navy)] ring-2 ring-[var(--card)]">
          <CircleFace circle={circle} letters={1} />
        </span>
      )}
    </span>
  )
}
