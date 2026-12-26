'use client'

import { useState } from 'react'
import AutoPlayVideo from './AutoPlayVideo'
import { HIDE_AT_MOST, HIDE_AT_MOST_VIDEO, useFit, type Room } from './fit'

/**
 * A photo or video shown large (see fit.ts for the rule). When it doesn't suit the frame it's shown
 * whole, with a soft blurred copy of the photo behind it instead of black bars. The sliver that filling does hide comes mostly off the bottom,
 * since faces and headings sit near the top.
 */
export default function FitMedia({
  src,
  alt = '',
  video = false,
  hideAtMost = video ? HIDE_AT_MOST_VIDEO : HIDE_AT_MOST,
  room,
  framed = false,
  soundButton,
  soundButtonClassName,
  onError,
  loading,
  onSize,
  uprightFills = false,
  className = 'absolute inset-0',
}: {
  src: string
  alt?: string
  video?: boolean
  hideAtMost?: number
  /** Space to keep clear for buttons over the picture; only used when it's shown whole. */
  room?: Room
  /** Rounded corners and a thin light edge when it's shown whole, like a print on the page. */
  framed?: boolean
  soundButton?: boolean
  soundButtonClassName?: string
  /** Leave out to show a short message here instead. */
  onError?: () => void
  loading?: 'eager' | 'lazy'
  /** Tells the picture's own width and height, once known. */
  onSize?: (width: number, height: number) => void
  /** A normal upright phone video always fills the frame, however short the frame is. */
  uprightFills?: boolean
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const { frameRef, onShape, whole, box } = useFit(hideAtMost, room, uprightFills)
  const shaped = (width: number, height: number) => {
    onShape(width, height)
    onSize?.(width, height)
  }
  if (failed) return <span className={`${className} flex items-center justify-center text-[13px] font-semibold text-white/70`}>This photo couldn&apos;t load</span>
  const place = `absolute ${whole ? `max-w-none object-fill ${framed ? 'rounded-[14px] shadow-[0_0_0_0.75px_rgba(255,255,255,0.22),0_12px_32px_rgba(0,0,0,0.45)]' : ''}` : 'inset-0 size-full object-cover object-[50%_15%]'}`
  return (
    <div ref={frameRef} data-whole={whole || undefined} className={`${className} overflow-hidden`}>
      {video ? (
        <AutoPlayVideo src={src} soundButton={soundButton} soundButtonClassName={soundButtonClassName} className={place} style={box} onShape={shaped} />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {whole && <img src={src} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-2xl" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            loading={loading}
            draggable={false}
            style={box}
            className={place}
            onLoad={(event) => shaped(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
            onError={() => (onError ? onError() : setFailed(true))}
          />
        </>
      )}
    </div>
  )
}
