'use client'

import { useEffect, useRef, useState } from 'react'
import { ZoomIn } from 'lucide-react'

export interface PlacerShape {
  /** Width over height of the frame. */
  ratio: number
  /** Width of the finished picture in px. */
  width: number
  round?: boolean
}

export const COVER_SHAPE: PlacerShape = { ratio: 16 / 7, width: 1440 }
export const PHOTO_SHAPE: PlacerShape = { ratio: 1, width: 900, round: true }

/** The part of the picture inside the frame, as a JPEG. */
async function cut(img: HTMLImageElement, shape: PlacerShape, spot: { x: number; y: number; zoom: number }): Promise<File> {
  const { sw, sh, sx, sy } = crop(img, shape.ratio, spot)
  // Never blow a small picture up.
  const width = Math.min(shape.width, Math.max(1, Math.round(sw)))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.max(1, Math.round(width / shape.ratio))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  ctx.fillStyle = '#FFFFFF' // See-through PNGs would turn black as a JPEG.
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
  if (!blob) throw new Error('no picture')
  return new File([blob], 'circle.jpg', { type: 'image/jpeg' })
}

/** x and y run 0 to 1: how far along its spare room the frame sits. */
function crop(img: { naturalWidth: number; naturalHeight: number }, ratio: number, { x, y, zoom }: { x: number; y: number; zoom: number }) {
  const { naturalWidth: w, naturalHeight: h } = img
  const sw = Math.min(w, h * ratio) / zoom
  const sh = sw / ratio
  return { sw, sh, sx: (w - sw) * x, sy: (h - sh) * y }
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))

/**
 * Drag and zoom a picked picture inside the shape it will be shown in. `cutRef` gives the
 * finished file when the person taps the button.
 */
export default function PhotoPlacer({ src, shape, disabled, cutRef, onUnreadable }: {
  src: string
  shape: PlacerShape
  disabled?: boolean
  cutRef: React.MutableRefObject<(() => Promise<File>) | null>
  /** The browser can't open this file (some HEIC photos on Android). */
  onUnreadable: () => void
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [spot, setSpot] = useState({ x: 0.5, y: 0.5, zoom: 1 })
  const frame = useRef<HTMLDivElement>(null)
  const last = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => {
    cutRef.current = img ? () => cut(img, shape, spot) : null
    return () => {
      cutRef.current = null
    }
  }, [cutRef, img, shape, spot])

  const nudge = (dx: number, dy: number) => {
    const box = frame.current?.getBoundingClientRect()
    if (!img || !box || disabled) return
    setSpot((s) => {
      const { sw, sh } = crop(img, shape.ratio, s)
      const perPx = sw / box.width
      const roomX = img.naturalWidth - sw
      const roomY = img.naturalHeight - sh
      return { ...s, x: roomX > 0.5 ? clamp(s.x - (dx * perPx) / roomX) : 0.5, y: roomY > 0.5 ? clamp(s.y - (dy * perPx) / roomY) : 0.5 }
    })
  }

  const part = img ? crop(img, shape.ratio, spot) : null
  return (
    <div>
      <div
        ref={frame}
        role="group"
        aria-label="Your picture. Drag, or use the arrow keys, to move it"
        tabIndex={0}
        className={`relative mx-auto touch-none select-none overflow-hidden border-[1.5px] border-[var(--ink)] bg-[#E4DFD2] ${shape.round ? 'max-w-[240px] rounded-full' : 'rounded-[20px]'} ${disabled ? 'opacity-60' : 'cursor-grab active:cursor-grabbing'}`}
        style={{ aspectRatio: shape.ratio }}
        onPointerDown={(e) => {
          if (last.current) return
          last.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (last.current?.id !== e.pointerId) return
          nudge(e.clientX - last.current.x, e.clientY - last.current.y)
          last.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key]
          if (!step) return
          e.preventDefault()
          nudge(step[0], step[1])
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={(e) => setImg(e.currentTarget)}
          onError={onUnreadable}
          className="pointer-events-none absolute max-w-none"
          style={
            img && part
              ? { width: `${(img.naturalWidth / part.sw) * 100}%`, height: `${(img.naturalHeight / part.sh) * 100}%`, left: `${(-part.sx / part.sw) * 100}%`, top: `${(-part.sy / part.sh) * 100}%` }
              : { opacity: 0 }
          }
        />
      </div>
      <label className="mt-3.5 flex h-11 items-center gap-3 px-1">
        <ZoomIn className="size-5 shrink-0 text-[var(--muted)]" strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Zoom</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.02}
          value={spot.zoom}
          disabled={!img || disabled}
          onChange={(e) => setSpot((s) => ({ ...s, zoom: Number(e.target.value) }))}
          className="h-11 min-w-0 flex-1 accent-[var(--navy)]"
        />
      </label>
    </div>
  )
}
