'use client'

import { useEffect, useRef, useState } from 'react'
import { Heart } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { socialService } from '@/services/api'
import { syncPactLike } from '@/lib/syncPactLike'

interface LikeButtonProps {
  pactId: number
  count?: number
  liked?: boolean
  /** 'stage' (default) = round button over media; 'row' = heart and count in a card's action row. */
  /** stage: round floating button; row: icon + count in a row; rail: icon over count, white, for the full-screen viewer's side rail. */
  variant?: 'stage' | 'row' | 'rail'
  className?: string
}

/**
 * Heart like for a pact. Toggles instantly, reverts if the server rejects it.
 * Replaces the old camera-based cheer on the pact detail page and moment viewer.
 */
export default function LikeButton({ pactId, count = 0, liked: initialLiked = false, variant = 'stage', className = '' }: LikeButtonProps) {
  const [liked, setLiked] = useState(initialLiked)
  const [likeCount, setLikeCount] = useState(count)
  const inFlight = useRef(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    setLiked(initialLiked)
    setLikeCount(count)
  }, [initialLiked, count, pactId])

  const toggle = async () => {
    if (inFlight.current) return
    inFlight.current = true
    const was = liked
    const optimistic = Math.max(0, likeCount + (was ? -1 : 1))
    setLiked(!was)
    setLikeCount(optimistic)
    syncPactLike(queryClient, pactId, { liked: !was, likeCount: optimistic })
    try {
      const response: any = was ? await socialService.unlikePact(pactId) : await socialService.likePact(pactId)
      const server = response?.data
      if (server && typeof server.like_count === 'number') {
        setLikeCount(server.like_count)
        setLiked(Boolean(server.liked))
        syncPactLike(queryClient, pactId, { liked: Boolean(server.liked), likeCount: server.like_count })
      }
    } catch {
      setLiked(was)
      setLikeCount(likeCount)
      syncPactLike(queryClient, pactId, { liked: was, likeCount })
    } finally {
      inFlight.current = false
    }
  }

  if (variant === 'rail') {
    return (
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={liked ? 'Unlike this pact' : 'Like this pact'}
        aria-pressed={liked}
        className={`flex min-h-[52px] w-12 flex-col items-center justify-center gap-0.5 text-[12px] font-bold text-white transition active:scale-95 ${className}`}
        style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.5))' }}
      >
        <Heart className="size-7" strokeWidth={2} fill={liked ? 'var(--like)' : 'none'} color={liked ? 'var(--like)' : '#FFFFFF'} />
        {likeCount > 0 && likeCount}
      </button>
    )
  }

  if (variant === 'row') {
    return (
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={liked ? 'Unlike this pact' : 'Like this pact'}
        aria-pressed={liked}
        className={`flex h-11 items-center gap-1.5 px-2 text-[14px] font-extrabold transition active:scale-95 ${liked ? 'text-[var(--like)]' : 'text-[var(--ink)]'} ${className}`}
      >
        <Heart className="h-6 w-6" strokeWidth={2} fill={liked ? 'var(--like)' : 'none'} />
        {likeCount > 0 && likeCount}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-label={liked ? 'Unlike this pact' : 'Like this pact'}
      aria-pressed={liked}
      className={`flex size-12 flex-col items-center justify-center rounded-full bg-[var(--card)] text-[var(--like)] shadow-lg transition active:scale-95 ${className}`}
    >
      <Heart className="size-[18px]" strokeWidth={1.9} fill={liked ? 'var(--like)' : 'none'} />
      <span className="text-[11px] font-bold leading-none text-[var(--ink)]">{likeCount}</span>
    </button>
  )
}
