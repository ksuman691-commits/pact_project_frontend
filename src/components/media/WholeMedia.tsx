'use client'

import { useState } from 'react'
import AutoPlayVideo from './AutoPlayVideo'

/**
 * A photo or video exactly as it was sent: edge to edge, nothing cut off and nothing behind it.
 * The frame takes the picture's own shape, so a tall photo makes a tall card (owner, 27 Dec 2026).
 * Used for dare proof. FitMedia is the other way round: the picture has to suit a set frame.
 *
 * On a wide screen a tall one stops at the height of the window, still whole.
 */

// Shapes already seen (width / height), so a photo you come back to doesn't make the page jump.
const shapes = new Map<string, number>()
/** Links are signed afresh now and then; the file is what comes before the "?". */
const fileOf = (src: string) => src.split('?')[0]

export default function WholeMedia({
  src,
  alt = '',
  video = false,
  loading,
  onError,
}: {
  src: string
  alt?: string
  video?: boolean
  loading?: 'eager' | 'lazy'
  onError?: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const shaped = (width: number, height: number) => {
    if (width && height) shapes.set(fileOf(src), width / height)
    setLoaded(true)
  }
  // "auto": the picture's own shape once it's here; until then the last one we saw, or 4:5.
  const style: React.CSSProperties = { aspectRatio: `auto ${shapes.get(fileOf(src)) ?? '4 / 5'}` }
  const place = 'block h-auto w-full max-w-full sm:max-h-[85svh] sm:w-auto'
  return (
    <div data-whole-media className={`relative flex w-full justify-center ${loaded ? '' : 'bg-[var(--card-muted)] sm:min-h-[240px]'}`}>
      {video ? (
        <AutoPlayVideo src={src} soundButtonClassName="right-3 top-3" className={place} style={style} onShape={shaped} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={loading}
          draggable={false}
          className={place}
          style={style}
          onLoad={(event) => shaped(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
          onError={onError}
        />
      )}
    </div>
  )
}
