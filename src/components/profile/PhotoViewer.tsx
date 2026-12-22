'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Camera, X } from 'lucide-react'
import BodyPortal from '@/components/BodyPortal'
import { useBackToClose } from '@/hooks/useBackToClose'
import { photoAtSize } from '@/lib/photoUrl'

interface PhotoViewerProps {
  open: boolean
  url?: string | null
  name: string
  username?: string | null
  onClose: () => void
  /** Your own photo: offers Change photo under it. */
  onChange?: () => void
}

/** A profile photo, full screen. Closes with X, a tap outside it, a swipe down, Back or Escape. */
export default function PhotoViewer(props: PhotoViewerProps) {
  const open = props.open && Boolean(props.url)
  useBackToClose(open, props.onClose)
  if (!open) return null
  return (
    <BodyPortal>
      <Viewer {...props} url={props.url as string} />
    </BodyPortal>
  )
}

function Viewer({ url, name, username, onClose, onChange }: PhotoViewerProps & { url: string }) {
  const still = useReducedMotion()
  const closeButton = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  const [sharp, setSharp] = useState(false)
  const [failed, setFailed] = useState(false)
  const large = photoAtSize(url, 1024)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  return (
    <div role="dialog" aria-modal="true" aria-label={`${name}'s photo`} className="fixed inset-0 z-[100] flex flex-col text-white" style={{ background: '#0F1014' }}>
      <div className="flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-extrabold">{name}</div>
          {username && <div className="truncate text-[13px] text-white/70">@{username}</div>}
        </div>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-11 shrink-0 items-center justify-center rounded-full"
          style={{ background: 'rgba(255,255,255,0.14)' }}
        >
          <X className="size-5" strokeWidth={2.4} />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden" onClick={onClose}>
        {failed ? (
          <p className="px-8 text-center text-[15px] text-white/80">This photo couldn&apos;t load. Close it and try again.</p>
        ) : (
          <motion.div
            className="relative w-full max-w-[512px] cursor-grab touch-none"
            // The app animates every property by default; that would make the photo trail the finger.
            style={{ transitionProperty: 'none' }}
            initial={still ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            drag="y"
            dragSnapToOrigin
            dragElastic={0.7}
            dragConstraints={{ top: 0, bottom: 0 }}
            onDragEnd={(_event, info) => {
              if (Math.abs(info.offset.y) > 90 || Math.abs(info.velocity.y) > 600) onClose()
            }}
            onClick={(event) => event.stopPropagation()}
          >
            {/* The photo already on the page shows at once; a larger one, if there is one, lands on top. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`${name}'s profile photo`} draggable={false} onError={() => setFailed(true)} className="block max-h-[72dvh] w-full select-none object-contain" />
            {large !== url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={large} alt="" draggable={false} onLoad={() => setSharp(true)} className="absolute inset-0 size-full select-none object-contain" style={{ opacity: sharp ? 1 : 0 }} />
            )}
          </motion.div>
        )}
      </div>

      <div className="flex min-h-[84px] items-start justify-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        {onChange && (
          <button type="button" onClick={onChange} className="flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-extrabold text-[var(--navy)] active:scale-[0.98]">
            <Camera className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
            Change photo
          </button>
        )}
      </div>
    </div>
  )
}
