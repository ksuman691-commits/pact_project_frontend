'use client'

import { useCallback, useState } from 'react'

/**
 * One rule for showing someone's photo or video large: fill the frame when that hides only a sliver,
 * otherwise show all of it. A phone screenshot used to lose its top and bottom, and a normal photo
 * lost its sides on a tall screen (26 Dec 2026). Small thumbnails still crop; they only have to be
 * recognisable.
 */

/** Filling may hide this much of the picture in total (both edges together). */
export const HIDE_AT_MOST = 0.1
/** Videos on a card: a normal upright one fills it, as it always did (a tap opens it whole). Only odd shapes, like a recording of a phone's screen, are shown whole. */
export const HIDE_AT_MOST_VIDEO = 0.36
/** Full screen, where filling the phone matters more: a 9:16 photo still goes edge to edge. */
export const HIDE_AT_MOST_FULL = 0.2

/** 9:16, with a little room for odd sizes; a recording of a phone's screen is narrower than this. */
const UPRIGHT = 0.54

export interface Size {
  w: number
  h: number
}

/** How much of a picture goes missing when it fills the frame: 0 to 1. */
export function hiddenWhenFilled(frame: Size, media: Size): number {
  if (!frame.w || !frame.h || !media.w || !media.h) return 0
  const f = frame.w / frame.h
  const m = media.w / media.h
  return 1 - Math.min(f / m, m / f)
}

export interface Room {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

/**
 * `frameRef` goes on the box the picture sits in, `onShape` gets the picture's own size once known.
 * `uprightFills`: a normal phone video fills the frame whatever its height (it looked shrunk otherwise).
 * `whole` says to show all of it; `box` is where it then goes, clear of `room` (the buttons on top).
 */
export function useFit(hideAtMost = HIDE_AT_MOST, room: Room = {}, uprightFills = false) {
  const [frame, setFrame] = useState<Size>({ w: 0, h: 0 })
  const [media, setMedia] = useState<Size>({ w: 0, h: 0 })
  const frameRef = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const measure = () => setFrame((was) => (was.w === el.clientWidth && was.h === el.clientHeight ? was : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const onShape = useCallback((w: number, h: number) => setMedia((was) => (was.w === w && was.h === h ? was : { w, h })), [])
  const upright = uprightFills && media.h > media.w && media.w / media.h >= UPRIGHT
  const whole = !upright && hiddenWhenFilled(frame, media) > hideAtMost
  let box: React.CSSProperties | undefined
  if (whole) {
    const { top = 0, right = 0, bottom = 0, left = 0 } = room
    const w = Math.max(1, frame.w - left - right)
    const h = Math.max(1, frame.h - top - bottom)
    const scale = Math.min(w / media.w, h / media.h)
    const width = Math.round(media.w * scale)
    const height = Math.round(media.h * scale)
    box = { width, height, left: Math.round(left + (w - width) / 2), top: Math.round(top + (h - height) / 2) }
  }
  return { frameRef, onShape, whole, box }
}
