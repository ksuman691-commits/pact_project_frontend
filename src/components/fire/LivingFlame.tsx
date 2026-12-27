'use client'

import { useEffect, useId, useRef } from 'react'
import { useReduceMotion } from '@/hooks/useReduceMotion'

/** The flame's size everywhere, in px: the same as the "On a roll" flame. It never grows with the avatar. */
export const FLAME_SIZE = 14
/** Photos smaller than this have no room for a flame. */
export const FLAME_MIN_AVATAR = 32

/*
 * The motion of each part: [selector, seconds per loop, keyframes]. The three tongues stand on one base and only
 * line up again after minutes; the gust bends the whole flame now and then; one ember rises.
 *
 * Started from here rather than as CSS keyframes: React listens for animationiteration, so CSS loops wake the page
 * at every restart (two dozen flames kept a slow phone's processor 45% busy). These send no events, and move only
 * transform and opacity, so the graphics chip runs them alone.
 */
const PARTS: [string, number, Keyframe[]][] = [
  ['.cp-fire-outer', 0.93, [
    { transform: 'scale(1, 1) skewX(0deg)' },
    { offset: 0.22, transform: 'scale(0.93, 1.1) skewX(-6deg)' },
    { offset: 0.46, transform: 'scale(1.05, 0.93) skewX(3deg)' },
    { offset: 0.71, transform: 'scale(0.95, 1.07) skewX(7deg)' },
    { offset: 0.86, transform: 'scale(1.03, 0.97) skewX(-2deg)' },
    { transform: 'scale(1, 1) skewX(0deg)' },
  ]],
  ['.cp-fire-mid', 0.71, [
    { transform: 'scale(1, 1) skewX(3deg)' },
    { offset: 0.28, transform: 'scale(0.88, 1.2) skewX(9deg)' },
    { offset: 0.55, transform: 'scale(1.08, 0.84) skewX(-5deg)' },
    { offset: 0.78, transform: 'scale(0.94, 1.12) skewX(-10deg)' },
    { transform: 'scale(1, 1) skewX(3deg)' },
  ]],
  ['.cp-fire-core', 0.53, [
    { transform: 'scale(1, 1) skewX(-3deg)' },
    { offset: 0.35, transform: 'scale(0.84, 1.3) skewX(-8deg)' },
    { offset: 0.68, transform: 'scale(1.14, 0.78) skewX(8deg)' },
    { transform: 'scale(1, 1) skewX(-3deg)' },
  ]],
  ['.cp-fire-gust', 3.7, [
    { transform: 'skewX(0deg) scaleY(1)' },
    { offset: 0.58, transform: 'skewX(0deg) scaleY(1)' },
    { offset: 0.64, transform: 'skewX(-13deg) scaleY(1.05)' },
    { offset: 0.7, transform: 'skewX(9deg) scaleY(0.96)' },
    { offset: 0.77, transform: 'skewX(-4deg) scaleY(1)' },
    { offset: 0.84, transform: 'skewX(0deg) scaleY(1)' },
    { transform: 'skewX(0deg) scaleY(1)' },
  ]],
  ['.cp-fire-ember', 2.5, [
    { opacity: 0, transform: 'translate(0, 3px)' },
    { offset: 0.52, opacity: 0, transform: 'translate(0, 3px)' },
    { offset: 0.58, opacity: 1, transform: 'translate(0.3px, 2px)' },
    { offset: 0.8, opacity: 0.9, transform: 'translate(1.5px, -2px)' },
    { opacity: 0, transform: 'translate(0.3px, -4px)' },
  ]],
]

// One observer for every flame on the page: a flame off screen stops moving.
const burning = new WeakMap<Element, Animation[]>()
let watcher: IntersectionObserver | null = null

/** Lights a flame; the function it returns puts it out. `phase` (0 to 1) is where in its motion it starts. */
function light(node: HTMLElement, phase: number): () => void {
  if (typeof node.animate !== 'function') return () => {}
  const motion = PARTS.flatMap(([part, seconds, frames]) => {
    const target = node.querySelector(part)
    if (!target) return []
    const animation = target.animate(frames.map((frame) => ({ easing: 'ease-in-out', ...frame })), { duration: seconds * 1000, iterations: Infinity, easing: 'linear' })
    animation.currentTime = phase * 31_000
    return [animation]
  })
  burning.set(node, motion)
  if (typeof IntersectionObserver !== 'undefined') {
    watcher ??= new IntersectionObserver((entries) => {
      for (const entry of entries) burning.get(entry.target)?.forEach((a) => (entry.isIntersecting ? a.play() : a.pause()))
    }, { rootMargin: '40px' })
    watcher.observe(node)
  }
  return () => {
    watcher?.unobserve(node)
    motion.forEach((a) => a.cancel())
  }
}

/** 0 to 1, the same on the server and the phone, far apart for flames next to each other. */
function phaseOf(id: string): number {
  let hash = 2166136261
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

const BODY = 'M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4z'

/**
 * A tiny fire that never stops (owner, 27 Dec 2026): a red tongue, an orange one and a yellow core,
 * each swaying on its own time so the pattern doesn't visibly repeat, a gust that bends the tip now
 * and then, and one ember. Still under "reduce motion".
 * `cutout` adds a thin white edge, so it reads on any photo.
 */
export default function LivingFlame({ cutout = false, className = '' }: { cutout?: boolean; className?: string }) {
  const phase = phaseOf(useId())
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReduceMotion()
  useEffect(() => (ref.current && !reduce ? light(ref.current, phase) : undefined), [phase, reduce])
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`cp-fire relative inline-block shrink-0 ${className}`}
      style={{ width: FLAME_SIZE, height: FLAME_SIZE }}
    >
      {/* Each tongue is a picture in its own box, and the box moves: browsers can't hand over a moving picture that draws past its edge. */}
      <span className="cp-fire-gust">
        <span className="cp-fire-outer">
          <svg viewBox="0 0 24 24">
            {cutout && <path d={BODY} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7.6" strokeLinejoin="round" />}
            <path d={BODY} fill="#E5363B" stroke="#E5363B" strokeWidth="2.6" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="cp-fire-mid">
          <svg viewBox="0 0 24 24">
            <path d="M12.3 8.4c.5 3 4.9 4.6 4.9 8.7a5.2 5.2 0 0 1-10.4 0c0-1.7.8-2.6 1.5-3.5.8 1.3 2 1.4 2.7.7.6-1.9.1-3.9 1.3-5.9z" fill="#FF7A1A" />
          </svg>
        </span>
        <span className="cp-fire-core">
          <svg viewBox="0 0 24 24">
            <path d="M12.2 13.2c.4 1.7 2.9 2.6 2.9 5a3.1 3.1 0 0 1-6.2 0c0-1.3.8-1.9 1.3-2.7.4.6.8.7 1.2.5.1-1.1.2-1.9.8-2.8z" fill="#FFD23F" />
          </svg>
        </span>
      </span>
      <span className="cp-fire-ember" />
    </span>
  )
}

/**
 * The flame on the edge of a round photo `size` px wide. The parent must be `relative` and as big as
 * the photo. `corner="top"` when a tick, a plus or a camera already sits at the bottom right.
 */
export function AvatarFlame({ size, corner = 'bottom', inset = 0 }: { size: number; corner?: 'bottom' | 'top'; inset?: number }) {
  if (size < FLAME_MIN_AVATAR) return null
  // Centred where the circle's edge crosses the diagonal.
  const offset = Math.round(size * 0.1464 - FLAME_SIZE / 2) + inset
  return (
    <span className="pointer-events-none absolute z-[1] flex" style={{ right: offset, [corner]: offset }}>
      <LivingFlame cutout />
    </span>
  )
}
