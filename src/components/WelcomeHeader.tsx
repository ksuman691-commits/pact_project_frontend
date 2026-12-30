'use client'

import { Search } from 'lucide-react'
import { useState } from 'react'
import LogoMark from '@/components/LogoMark'
import CircleMark from '@/components/brand/CircleMark'
import NotificationsButton from '@/components/home/NotificationsButton'
import QuickCreateButtons from '@/components/home/QuickCreateButtons'
import UserAvatarLink from '@/components/UserAvatarLink'
import GlobalSearchSheet from '@/components/search/GlobalSearchSheet'

interface WelcomeHeaderProps {
  userName?: string
  avatarUrl?: string | null
  onFire?: boolean | null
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
 * the CirclePact wordmark on the left; on the right a cobalt + (new pact) and a yellow
 * bolt (dare someone) that take turns to animate, then search, notifications and
 * your profile as plain icons. Once it scrolls away, HomeFoldedBar takes over.
 */
export default function WelcomeHeader({
  userName = 'User',
  avatarUrl = null,
  onFire = false,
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
      <header className="mx-auto max-w-md pb-0.5 pl-4 pr-3 pt-2">
        <div className="flex items-center">
          <h1 className="m-0 mr-auto flex min-w-0 items-center overflow-hidden">
            {/* Under 380 px wide the name doesn't fit beside five buttons, so only the mark shows. */}
            <LogoMark size={21} animate className="max-[379px]:hidden" />
            <span role="img" aria-label="CirclePact" className="hidden max-[379px]:inline-flex">
              <CircleMark size={26} animation="draw" />
            </span>
          </h1>

          <QuickCreateButtons onCreatePact={onCreatePact} onCreateDare={onCreateDare} />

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

          <NotificationsButton count={notificationCount} onClick={onNotificationsClick} />

          <UserAvatarLink name={userName} avatarUrl={avatarUrl} onFire={onFire} href="/profile" size={38} className="ml-0.5 flex-shrink-0" streak={streak} atRisk={atRisk} />
        </div>
      </header>
      <GlobalSearchSheet isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
