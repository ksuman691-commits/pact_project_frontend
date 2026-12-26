'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { usePendingDareCount } from '@/hooks/usePendingDareCount'
import { useAuthStore } from '@/store/auth'
import QuickPostButton from '@/components/QuickPostButton'
import { STORIES_ENABLED } from '@/lib/stories'
import { useGlideTarget } from '@/lib/tabGlide'

// Leaderboard was dropped from the nav deliberately (it 404s and we're not
// fixing that route here) — exactly 4 items, Home → Circles → Pacts → Dares.
// "Curated" used to live here as its own destination; it's been folded into
// the Discover tabs on the Pacts and Dares pages instead, since those tabs
// already cover "browse things you haven't joined yet" and a separate
// bottom-nav entry for essentially the same purpose was redundant.
/*
 * Crisp outline icons, one shape each, drawn on a 24 px grid and shown at exactly
 * 24 px (at 26 px every edge fell between screen pixels and looked soft). The
 * open tab draws the same shape in its own colour with a light fill (Home navy,
 * Circles red, Pacts blue, Dares yellow with an ink edge), so there are no
 * overlapping fills to leave jagged seams.
 */
const ICON = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, shapeRendering: 'geometricPrecision' }
const OFF = '#3D3F46'

function HomeIcon({ on }: { on: boolean }) {
  return (
    <svg {...ICON} stroke={on ? '#1F3A93' : OFF}>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" fill={on ? 'rgba(31,58,147,0.16)' : 'none'} />
    </svg>
  )
}
function CirclesIcon({ on }: { on: boolean }) {
  const fill = on ? 'rgba(229,54,59,0.14)' : 'none'
  return (
    <svg {...ICON} stroke={on ? '#E5363B' : OFF}>
      <circle cx="9" cy="12" r="6" fill={fill} />
      <circle cx="15" cy="12" r="6" fill={fill} />
    </svg>
  )
}
function PactsIcon({ on }: { on: boolean }) {
  const fill = on ? 'rgba(47,107,255,0.16)' : 'none'
  return (
    <svg {...ICON} stroke={on ? '#2F6BFF' : OFF}>
      <circle cx="9" cy="8" r="3.5" fill={fill} />
      <path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6z" fill={fill} />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16.5 14c2.6.2 4.5 2.2 4.5 5" />
    </svg>
  )
}
function DaresIcon({ on, flicker }: { on: boolean; flicker: boolean }) {
  return (
    <svg {...ICON} stroke={on ? '#17181D' : OFF} className={flicker ? 'cp-zap' : undefined}>
      <path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11h-6.5z" fill={on ? '#FFD23F' : 'none'} />
    </svg>
  )
}

const authItems = [
  { href: '/feed', label: 'Home', color: 'var(--navy)' },
  { href: '/circles', label: 'Circles', color: 'var(--circles-deep)' },
  { href: '/pacts', label: 'Pacts', color: 'var(--pacts-ink)' },
  // Yellow text is unreadable on the cream bar, so the Dares label stays ink.
  { href: '/dares', label: 'Dares', color: 'var(--ink)' },
]

const WHITE_TABS = ['/circles', '/pacts', '/dares']

export default function BottomNav() {
  const pathname = usePathname()
  const glideTarget = useGlideTarget()
  const { user, isInitialized } = useAuthStore()
  const isHiddenRoute =
    pathname?.startsWith('/auth') ||
    pathname?.startsWith('/onboarding') ||
    pathname === '/verify-age' ||
    pathname === '/consent' ||
    pathname === '/' ||
    // Public profile pages are a landing page of their own.
    pathname?.startsWith('/u/') ||
    pathname === '/terms' ||
    pathname === '/privacy' ||
    pathname === '/about' ||
    pathname?.startsWith('/pacts/create') ||
    pathname?.startsWith('/circles/create') ||
    // The circle wall is a public, unauthenticated share surface (linked from
    // the QR code / social shares) — it must not show the members-only app
    // shell nav, which would overlap its own "Join CirclePact" CTA and tempt
    // logged-out visitors into auth-gated routes that just bounce them to login.
    pathname?.endsWith('/wall') ||
    // A chat screen owns the bottom edge: its message box sits there, and the
    // floating tab bar was drawn on top of it, so nobody could type.
    /^\/pacts\/[^/]+\/chat(\/|$)/.test(pathname || '')

  // Circles, Pacts and Dares are white, edge to edge, with thin black lines: the bars around them
  // (this one, and the phone's own at the top) match while one of them is open.
  const white = WHITE_TABS.includes(glideTarget ?? pathname ?? '')
  useEffect(() => {
    document.documentElement.toggleAttribute('data-white-tab', white)
    const bar = document.querySelector('meta[name="theme-color"]')
    bar?.setAttribute('content', white ? '#FFFFFF' : '#F4EFE4')
  }, [white])

  // Shares the Dares page's "my dares" query; off on signed-out and hidden
  // routes (asking while signed out 401s and loops through sign-in).
  const pendingForYouCount = usePendingDareCount(!isHiddenRoute)

  // Nobody signed in: no app tabs (they only lead to sign-in). The 404 page showed them
  // to signed-out visitors (site review item 10).
  if (isHiddenRoute || (isInitialized && !user)) {
    return null
  }

  // A swipe lights up the tab it's landing on straight away.
  const isActive = (href: string) => glideTarget ? glideTarget === href : pathname === href || pathname?.startsWith(href + '/')

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t"
      style={{
        // The ring round the camera is cut out of the page's colour.
        ...(white ? { ['--paper' as string]: '#FFFFFF' } : {}),
        background: white ? '#FFFFFF' : 'var(--card)',
        borderColor: white ? '#17181D' : 'var(--hairline)',
        paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
        paddingTop: '8px',
        paddingLeft: '8px',
        paddingRight: '8px',
      }}
    >
      {authItems.map((item, index) => {
        const active = isActive(item.href)
        const isDares = item.href === '/dares'
        const link = (
          <Link
            key={item.href}
            href={item.href}
            className="relative flex flex-1 flex-col items-center justify-center gap-1"
            style={{ minHeight: 44 }}
            title={item.label}
            aria-label={isDares && pendingForYouCount > 0 ? `Dares, ${pendingForYouCount} waiting for you` : item.label}
            aria-current={active ? 'page' : undefined}
          >
            <span className="relative flex items-center justify-center">
              {/* Remounted when the tab opens, so the pop plays each time. */}
              <span key={active ? 'on' : 'off'} className={active ? 'cp-tab-pop flex' : 'flex'}>
                {item.href === '/feed' ? <HomeIcon on={active} /> : item.href === '/circles' ? <CirclesIcon on={active} /> : item.href === '/pacts' ? <PactsIcon on={active} /> : <DaresIcon on={active} flicker={isDares && pendingForYouCount > 0} />}
              </span>
              {isDares && pendingForYouCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-3 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--ink)] px-1 text-[10px] font-bold leading-none text-[var(--dare)]"
                >
                  {pendingForYouCount > 9 ? '9+' : pendingForYouCount}
                </span>
              )}
            </span>
            {/* Active-state indicator: a small dot above the label instead
                of a filled/glowing icon background. */}
            <span
              aria-hidden="true"
              className="h-[5px] w-[5px] rounded-full"
              style={{ background: active ? item.color : 'transparent' }}
            />
            <span
              className="text-[12px] leading-none"
              style={{
                color: active ? item.color : '#3D3C39',
                fontWeight: active ? 800 : 600,
              }}
            >
              {item.label}
            </span>
          </Link>
        )
        // The camera sits raised in the middle, between Circles and Pacts.
        if (index === 2 && user && STORIES_ENABLED) {
          return [<QuickPostButton key="camera" />, link]
        }
        return link
      })}
    </nav>
  )
}
