'use client'

import { Search } from 'lucide-react'
import { useState } from 'react'
import LogoMark from '@/components/LogoMark'
import NotificationsButton from '@/components/home/NotificationsButton'
import { CreateRow } from '@/components/home/QuickCreateButtons'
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
  /** Make a pact, under the top bar. */
  onCreatePact?: () => void
  /** Send a dare, beside it. */
  onCreateDare?: () => void
}

const iconButton =
  'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition active:scale-95'

/**
 * Home's top bar (1c, https://claude.ai/artifact/N6URxVHQcBqTvVAaipAD2q#artboard-Main3):
 * the CirclePact wordmark on the left; search, notifications and your profile as plain
 * icons on the right; then Make a pact and Send a dare in words, side by side (30 Dec 2026).
 * Once it scrolls away, HomeFoldedBar takes over.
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
            <LogoMark size={21} animate />
          </h1>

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
        <div className="pb-1.5 pr-1 pt-1.5">
          <CreateRow onCreatePact={onCreatePact} onCreateDare={onCreateDare} />
        </div>
      </header>
      <GlobalSearchSheet isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
