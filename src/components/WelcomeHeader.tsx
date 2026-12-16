'use client'

import { Bell, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import LogoMark from '@/components/LogoMark'
import CircleMark from '@/components/brand/CircleMark'
import UserAvatarLink from '@/components/UserAvatarLink'
import GlobalSearchSheet from '@/components/search/GlobalSearchSheet'

interface WelcomeHeaderProps {
  userName?: string
  avatarUrl?: string | null
  notificationCount?: number
  onNotificationsClick?: () => void
  onSearch?: () => void
  /** Current streak in days: wraps the avatar in a tier ring. The chip itself now sits in Today. */
  streak?: number
  /** Pulses the ring amber-red to signal an approaching deadline with no proof yet. */
  atRisk?: boolean
  /** The blue + in the top bar. */
  onCreatePact?: () => void
  /** The yellow bolt in the top bar. */
  onCreateDare?: () => void
}

const iconButton =
  'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition active:scale-95'

/**
 * Home's top bar (1c, https://claude.ai/artifact/N6URxVHQcBqTvVAaipAD2q#artboard-Main3):
 * the CirclePact wordmark on the left; on the right a blue + (new pact) and a yellow
 * bolt (dare someone) that take turns to animate, then search, notifications and
 * your profile as plain icons.
 */
export default function WelcomeHeader({
  userName = 'User',
  avatarUrl = null,
  notificationCount = 0,
  onNotificationsClick,
  onSearch,
  streak,
  atRisk = false,
  onCreatePact,
  onCreateDare,
}: WelcomeHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <>
      <header className="mx-auto max-w-md pb-1 pl-4 pr-3 pt-4">
        <div className="flex items-center">
          <h1 className="m-0 mr-auto flex min-w-0 items-center overflow-hidden">
            {/* Under 380 px wide the name doesn't fit beside five buttons, so only the mark shows. */}
            <LogoMark size={21} animate className="max-[379px]:hidden" />
            <span role="img" aria-label="CirclePact" className="hidden max-[379px]:inline-flex">
              <CircleMark size={26} animation="draw" />
            </span>
          </h1>

          {onCreatePact && (
            <button type="button" onClick={onCreatePact} className={iconButton} aria-label="Start a new pact">
              <span className="cp-pact-pulse flex size-9 items-center justify-center rounded-full bg-[var(--pacts)]">
                <span className="cp-pact-turn flex">
                  <Plus className="size-[18px] text-white" strokeWidth={2.8} aria-hidden="true" />
                </span>
              </span>
            </button>
          )}
          {onCreateDare && (
            <button type="button" onClick={onCreateDare} className={iconButton} aria-label="Dare someone">
              <span className="cp-dare-glow flex size-9 items-center justify-center rounded-full bg-[var(--dare)]">
                <span className="cp-dare-zap flex">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--ink)" stroke="var(--ink)" strokeWidth={1.6} strokeLinejoin="round" aria-hidden="true">
                    <path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11h-6.5z" />
                  </svg>
                </span>
              </span>
            </button>
          )}
          {(onCreatePact || onCreateDare) && <span aria-hidden="true" className="mx-0.5 h-[22px] w-px bg-[var(--hairline)]" />}

          <button
            type="button"
            onClick={() => {
              setSearchOpen(true)
              onSearch?.()
            }}
            className={iconButton}
            aria-label="Search people, pacts and circles"
            data-testid="search-button"
          >
            <Search className="size-[22px]" strokeWidth={2} aria-hidden="true" />
          </button>

          <button type="button" onClick={onNotificationsClick} className={iconButton} aria-label={notificationCount > 0 ? `Notifications, ${notificationCount} unread` : 'Notifications'}>
            <Bell className="size-[22px]" strokeWidth={2} aria-hidden="true" />
            {notificationCount > 0 && (
              <span
                className="absolute right-0 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--paper)] bg-[var(--navy)] px-1 text-[10px] font-bold text-white"
                aria-hidden="true"
              >
                {notificationCount > 9 ? '9+' : notificationCount}
              </span>
            )}
          </button>

          <UserAvatarLink name={userName} avatarUrl={avatarUrl} href="/profile" size={38} className="ml-0.5 flex-shrink-0" streak={streak} atRisk={atRisk} />
        </div>
      </header>
      <GlobalSearchSheet isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
