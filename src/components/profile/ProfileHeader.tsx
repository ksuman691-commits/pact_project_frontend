'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import PhotoViewer from '@/components/profile/PhotoViewer'
import ProfilePhoto from '@/components/profile/ProfilePhoto'
import { AvatarFlame } from '@/components/fire/LivingFlame'

const INK = '#20232B'
const MUTED = '#5F6572'
const NAVY = '#243B70'
const LINE = '#CDD1D8'
const CARD = '#FFFFFF'

export interface ProfileHeaderProps {
  name: string
  username?: string | null
  avatarUrl?: string | null
  onFire?: boolean | null
  bio?: string | null
  followers?: number
  following?: number
  /** Live pacts, shown first in the numbers row. */
  activeCount?: number
  /** The Circle Score card, between the name and the buttons. */
  score?: ReactNode
  /** Navy ring around the photo when they posted a moment today. */
  hasMoment?: boolean
  onViewMoment?: () => void
  onFollowersClick?: () => void
  onFollowingClick?: () => void
  /** Tapping the Active count: your own Pacts page, or their Pacts tab. */
  onActiveClick?: () => void
  isOwn?: boolean
  /** Buttons row: Follow / Tip / Add to circle, or Edit / Share. */
  actions?: ReactNode
  /** Extra line under the actions (supporters, shared circle). */
  footer?: ReactNode
}

/**
 * The top of every profile, own or someone else's: photo, name, bio, the
 * follow counts, the Circle Score card and the buttons. Nothing else.
 */
export default function ProfileHeader({
  name,
  username,
  avatarUrl,
  onFire,
  bio,
  followers = 0,
  following = 0,
  activeCount,
  score,
  hasMoment = false,
  onViewMoment,
  onFollowersClick,
  onFollowingClick,
  onActiveClick,
  isOwn = false,
  actions,
  footer,
}: ProfileHeaderProps) {
  const [viewingPhoto, setViewingPhoto] = useState(false)
  // Navy ring with a paper gap when they posted today (12 Dec 2026 redesign).
  const ringStyle = hasMoment ? { border: `3px solid ${NAVY}`, padding: 3 } : { border: '3px solid transparent', padding: 3 }

  const avatar = (
    <span className="relative block size-[88px] shrink-0 rounded-full" style={{ ...ringStyle, boxSizing: 'border-box' }}>
      <span className="relative flex size-full items-center justify-center overflow-hidden rounded-full text-[24px] font-extrabold" style={{ background: 'var(--pacts-bg)', color: NAVY }}>
        <ProfilePhoto name={name} url={avatarUrl} />
      </span>
      {onFire && <AvatarFlame size={82} />}
    </span>
  )

  const stat = (value: number, label: string, onClick?: () => void) => {
    const body = (
      <>
        <span className="block text-[16px] font-extrabold leading-tight tabular-nums" style={{ color: INK }}>{value.toLocaleString('en-IN')}</span>
        <span className="block text-[12.5px]" style={{ color: MUTED }}>{label}</span>
      </>
    )
    return onClick ? (
      <button type="button" onClick={onClick} className="min-w-0 text-center">
        {body}
      </button>
    ) : (
      <div className="min-w-0 text-center">{body}</div>
    )
  }

  return (
    <section className="px-4 pt-1">
      <div className="flex items-center gap-4">
        {hasMoment && onViewMoment ? (
          <button type="button" onClick={onViewMoment} aria-label={`Watch ${isOwn ? 'your' : `${name}'s`} moment`} className="rounded-full">
            {avatar}
          </button>
        ) : avatarUrl ? (
          <button type="button" onClick={() => setViewingPhoto(true)} aria-label={`View ${isOwn ? 'your' : `${name}'s`} photo`} className="rounded-full transition active:scale-95">
            {avatar}
          </button>
        ) : (
          avatar
        )}
        <div className="grid min-w-0 flex-1" style={{ gridTemplateColumns: `repeat(${activeCount != null ? 3 : 2}, minmax(0, 1fr))` }}>
          {activeCount != null && stat(activeCount, 'Active', onActiveClick)}
          {stat(followers, followers === 1 ? 'Follower' : 'Followers', onFollowersClick)}
          {stat(following, 'Following', onFollowingClick)}
        </div>
      </div>

      <h1 className="mt-3 truncate text-[17px] font-extrabold leading-tight tracking-[-0.01em]" style={{ color: INK }}>{name}</h1>
      {bio ? (
        <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-[13px] leading-snug" style={{ color: INK }}>{bio}</p>
      ) : isOwn ? (
        <Link href="/profile/edit#bio" className="mt-0.5 inline-block text-[13px] font-semibold" style={{ color: NAVY }}>
          Add a bio
        </Link>
      ) : null}

      {score}
      {actions && <div className="mt-2.5 flex gap-2">{actions}</div>}
      {footer && <div className="mt-2.5 flex flex-col gap-2 empty:hidden">{footer}</div>}
      <PhotoViewer open={viewingPhoto} url={avatarUrl} name={name} username={username} onClose={() => setViewingPhoto(false)} />
    </section>
  )
}

/** Every button in the row under a name, yours or someone else's: three equal pills. */
export const profileActionRow = 'grid w-full auto-cols-fr grid-flow-col gap-2'
export const profileAction = 'relative flex h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13.5px] font-bold transition active:scale-[0.98] disabled:opacity-60 [&>svg]:size-[17px] [&>svg]:shrink-0'

/** Primary (navy), outline (navy border) and quiet (card) buttons used in the actions row. */
export const profileButton = {
  primary: { background: NAVY, color: '#FFFFFF', border: 0 },
  outline: { background: CARD, color: NAVY, border: `0.5px solid ${NAVY}` },
  quiet: { background: CARD, color: INK, border: `0.5px solid ${LINE}` },
  /** Second action next to a navy button (Tip, Edit): navy outline on paper. */
  ghost: { background: 'transparent', color: NAVY, border: `0.5px solid ${NAVY}` },
  /** The quiet one of the row: Following, Tips. */
  soft: { background: '#ECEEF2', color: INK, border: 0 },
  /** Yellow: the second colour of the row. */
  yellow: { background: 'var(--dare)', color: INK, border: 0 },
} as const
