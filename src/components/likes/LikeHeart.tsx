'use client'

import { useCallback, useEffect, useId, useState, type CSSProperties } from 'react'

const HEART = 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5'
// The same outline as two halves, each from the notch at the top to the tip at the bottom.
const LEFT = 'M12 6a.56.56 0 0 1-.409-.176A5.5 5.5 0 0 0 2 9.5C2 11.8 3.5 13.5 5 15l5.508 5.332A2 2 0 0 0 12 21'
const RIGHT = 'M12 6a.56.56 0 0 0 .409-.176A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313A2 2 0 0 1 12 21'
const STAR = 'M0-1Q.16-.16 1 0 .16.16 0 1-.16.16-1 0-.16-.16 0-1Z'
const RED = '#E5363B'
const CHIPS = [RED, '#FF7A1A', '#FFC72C', RED, '#FF7A1A', '#FFC72C']
/** A little longer than the animation in globals.css (.cp-carve). */
const PLAY_MS = 760

export type HeartPlay = { kind: 'like' | 'unlike'; n: number } | null

/** The animation to play: only ever started by the person's own tap, so nothing moves on load or while scrolling. */
export function useHeartPlay() {
  const [play, setPlay] = useState<HeartPlay>(null)
  const start = useCallback((kind: 'like' | 'unlike') => setPlay((prev) => ({ kind, n: (prev?.n ?? 0) + 1 })), [])
  useEffect(() => {
    if (!play) return
    const timer = window.setTimeout(() => setPlay(null), PLAY_MS)
    return () => window.clearTimeout(timer)
  }, [play])
  return [play, start] as const
}

/**
 * The like heart, carved from a spark (owner, 27 Dec 2026). A point of light splits at the notch and
 * runs down both sides, cutting the outline; where the halves meet it flashes and the red fills up
 * from the tip; six chips fly off, join into one thin circle for an instant (CirclePact), and break
 * into sparkles. Unliking drains the red. It takes the room of the plain heart; sparks stay within 8px.
 */
export default function LikeHeart({ liked, play, size = 24, strokeWidth = 2 }: { liked: boolean; play: HeartPlay; size?: number; strokeWidth?: number }) {
  const clip = `heart-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const carving = play?.kind === 'like' && liked
  const draining = play?.kind === 'unlike' && !liked
  const box = { width: size, height: size }
  const layer = 'absolute inset-0 overflow-visible'
  return (
    <span className="pointer-events-none relative inline-flex shrink-0" style={box} aria-hidden="true">
      {/* The heart at rest: the outline in the button's own colour, or full red. */}
      {!carving && (
        <svg viewBox="0 0 24 24" style={box} fill={liked ? RED : 'none'} stroke={liked ? RED : 'currentColor'} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
          <path d={HEART} />
        </svg>
      )}
      {draining && (
        <span key={play.n} className="cp-heart-drain absolute -inset-px overflow-hidden">
          <svg viewBox="0 0 24 24" className="absolute left-px top-px" style={box} fill={RED} stroke={RED} strokeWidth={strokeWidth} strokeLinejoin="round">
            <path d={HEART} />
          </svg>
        </span>
      )}
      {carving && (
        <span key={play.n} className="cp-carve absolute inset-0">
          <span className="cp-carve-heart absolute inset-0">
            <svg viewBox="0 0 24 24" className={layer} style={box} fill="none" strokeWidth={strokeWidth} strokeLinecap="round">
              <path className="cp-carve-old" d={HEART} stroke="#A9AFBC" />
              {[LEFT, RIGHT].map((d) => (
                <path key={d} className="cp-carve-cut" d={d} pathLength={1} stroke={RED} />
              ))}
            </svg>
            <span className="cp-carve-fill absolute -inset-px overflow-hidden">
              <svg viewBox="0 0 24 24" className="cp-carve-fill-in absolute left-px top-px" style={box} fill={RED} stroke={RED} strokeWidth={strokeWidth} strokeLinejoin="round">
                <path d={HEART} />
              </svg>
            </span>
            <svg viewBox="0 0 24 24" className={layer} style={box}>
              <clipPath id={clip}>
                <path d={HEART} />
              </clipPath>
              <g clipPath={`url(#${clip})`}>
                <path className="cp-carve-glint" d="M-9 26 -2-2H2L-5 26Z" fill="#FFFFFF" />
              </g>
              {[LEFT, RIGHT].map((d) => (
                <path key={d} className="cp-carve-light" d={d} pathLength={1} fill="none" stroke="#FFE9A8" strokeWidth={strokeWidth + 1} strokeLinecap="round" />
              ))}
            </svg>
          </span>
          <svg viewBox="0 0 24 24" className={layer} style={box}>
            <g transform="translate(12 20.6)">
              <path className="cp-carve-flash" d={STAR} fill="#FFE08A" stroke="#FFFFFF" strokeWidth="0.12" />
            </g>
            <g transform="translate(12 12)">
              <g className="cp-carve-orbit">
                {CHIPS.map((colour, i) => (
                  <circle key={i} className="cp-carve-chip" r="15.5" fill="none" stroke={colour} strokeWidth="1.4" strokeLinecap="round" pathLength={6} transform={`rotate(${i * 60})`} />
                ))}
              </g>
              {CHIPS.map((colour, i) => (
                <g key={i} transform={`rotate(${i * 60 + 80}) translate(15.5 0)`}>
                  <path className="cp-carve-sparkle" d={STAR} fill={colour} style={{ '--i': i } as CSSProperties} />
                </g>
              ))}
            </g>
          </svg>
        </span>
      )}
    </span>
  )
}
