'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import AutoPlayVideo from '@/components/media/AutoPlayVideo'

export type PagerSlide = { key: string; day: number | null; momentId: number | string | null; url?: string; video?: boolean; alt?: string }

/** A photo that fills the frame, or fits inside it over a blurred copy when it's wider than tall. */
function Photo({ src, alt }: { src: string; alt: string }) {
  const [wide, setWide] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return <span className="absolute inset-0 flex items-center justify-center text-[14px] font-semibold text-white/70">This photo couldn&apos;t load</span>
  return (
    <>
      {wide && <Image src={src} alt="" fill unoptimized draggable={false} className="scale-110 object-cover opacity-60 blur-2xl" />}
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        draggable={false}
        onError={() => setFailed(true)}
        onLoad={(event) => setWide(event.currentTarget.naturalHeight < event.currentTarget.naturalWidth)}
        className={wide ? 'object-contain' : 'object-cover'}
      />
    </>
  )
}

/**
 * The pact page's photos, one per swipe, in the order they were posted. It is the browser's own
 * scroll-snap (like the feed card's), so the picture follows the finger. Days with nothing posted
 * are slides too. Only the slide on screen and its neighbours load.
 */
export default function PhotoPager({
  slides,
  activeKey,
  onChange,
  renderEmpty,
  renderOver,
}: {
  slides: PagerSlide[]
  activeKey: string
  onChange: (slide: PagerSlide) => void
  /** A day with nothing posted. */
  renderEmpty: (slide: PagerSlide) => React.ReactNode
  /** Drawn on a photo, and moves with it: who posted, when, the GIF. */
  renderOver: (slide: PagerSlide) => React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const active = Math.max(0, slides.findIndex((slide) => slide.key === activeKey))
  // Where the page itself is scrolling to (a tapped day, an arrow); null while a finger is in charge.
  const goingTo = useRef<number | null>(null)
  const shownKey = useRef(activeKey)
  const latest = useRef({ slides, active, onChange })
  latest.current = { slides, active, onChange }

  const align = useCallback((index: number, smooth: boolean) => {
    const el = ref.current
    if (!el) return
    const left = index * el.clientWidth
    if (Math.abs(el.scrollLeft - left) < 2) return
    goingTo.current = index
    el.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' })
  }, [])

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !el.clientWidth) return
    const now = Math.round(el.scrollLeft / el.clientWidth)
    if (now === active && goingTo.current == null) {
      shownKey.current = activeKey
      return
    }
    // A new photo or day was picked: slide to a neighbour, jump further. The same photo in a list
    // that changed around it (someone just posted) stays put without a visible move.
    const picked = shownKey.current !== activeKey
    shownKey.current = activeKey
    align(active, picked && Math.abs(now - active) === 1)
  }, [active, activeKey, slides.length, align])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => {
      if (!el.clientWidth) return
      const index = Math.round(el.scrollLeft / el.clientWidth)
      if (goingTo.current != null) {
        if (Math.abs(el.scrollLeft - goingTo.current * el.clientWidth) < 2) goingTo.current = null
        return
      }
      const { slides: list, active: current, onChange: report } = latest.current
      if (index === current || !list[index]) return
      shownKey.current = list[index].key
      report(list[index])
    }
    // A finger always wins over a scroll the page started.
    let from: { x: number; y: number; first: boolean; last: boolean } | null = null
    const onTouch = (event: TouchEvent) => {
      goingTo.current = null
      const t = event.touches[0]
      from = event.touches.length === 1 ? { x: t.clientX, y: t.clientY, first: el.scrollLeft < 2, last: el.scrollLeft > el.scrollWidth - el.clientWidth - 2 } : null
    }
    // Past the first or last photo Chrome takes a sideways swipe as "go back" and leaves the pact
    // (overscroll-behavior doesn't stop it when there's nothing to scroll), so it ends here.
    const onMove = (event: TouchEvent) => {
      if (!from || !event.cancelable) return
      const dx = event.touches[0].clientX - from.x
      const dy = event.touches[0].clientY - from.y
      if (Math.abs(dx) > Math.abs(dy) && ((from.first && dx > 0) || (from.last && dx < 0))) event.preventDefault()
    }
    // Rotating the phone changes the width of every slide.
    const resized = new ResizeObserver(() => align(latest.current.active, false))
    resized.observe(el)
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('touchstart', onTouch, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    return () => {
      resized.disconnect()
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('touchstart', onTouch)
      el.removeEventListener('touchmove', onMove)
    }
  }, [align])

  return (
    <div
      ref={ref}
      role="group"
      aria-label={`Photos, ${active + 1} of ${slides.length}`}
      tabIndex={slides.length > 1 ? 0 : undefined}
      className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {slides.map((slide, index) => {
        const near = Math.abs(index - active) <= 1
        return (
          <div key={slide.key} data-slide={slide.key} aria-hidden={index === active ? undefined : true} className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden bg-black">
            {!near ? null : slide.momentId == null ? (
              renderEmpty(slide)
            ) : (
              <>
                {slide.video ? (
                  <AutoPlayVideo src={slide.url as string} soundButtonClassName="right-3 top-[168px]" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <Photo src={slide.url as string} alt={slide.alt || ''} />
                )}
                {renderOver(slide)}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
