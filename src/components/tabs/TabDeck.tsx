'use client'

import { Activity, memo, startTransition, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth'
import { prefersReducedMotion } from '@/lib/motion'
import { setGlideTarget, TAB_HREFS } from '@/lib/tabGlide'
import { columnsOf, type ColumnMover } from './columnMover'
import { TabPanelContext } from './tabPanel'
import FeedTab from './FeedTab'
import CirclesTab from './CirclesTab'
import PactsTab from './PactsTab'
import DaresTab from './DaresTab'

// Same order as TAB_HREFS.
const PAGES: ComponentType[] = [FeedTab, CirclesTab, PactsTab, DaresTab]

// How far a finger moves before we decide whether this is a sideways swipe.
const DECIDE_PX = 8
// Swipes from the very edge belong to the phone's own Back gesture.
const EDGE_PX = 20
// Letting go past this much of the screen, or with a flick, turns the page.
const TURN_AT = 0.33
const FLICK_PX_PER_MS = 0.3
const FLICK_MIN_PX = 24
// Past the first or last tab the page gives a little, then stops.
const EDGE_GIVE = 0.22
const EDGE_GIVE_MAX = 56
const SETTLE_MIN_MS = 180
const SETTLE_MAX_MS = 340
// A photo strip that just moved keeps the next quick swipe, so flicking through photos doesn't
// throw you onto the next tab.
const STRIP_REST_MS = 400

interface Deck {
  /** The open tab. */
  shown: number
  /** A neighbour woken early, because a swipe reached it before it had been built. */
  wake: number | null
  /** Pages that exist: the open one, its neighbours (built quietly while idle), and ones swiped away from. */
  built: boolean[]
  /** Pages that have been open. */
  used: boolean[]
  /** Pages that arrived by swipe skip their entrance animation. */
  glided: boolean[]
  /** Goes up when a page should start afresh. */
  fresh: number[]
}

const only = (index: number) => TAB_HREFS.map((_, i) => i === index)
const withOn = (list: boolean[], index: number) => list.map((on, i) => on || i === index)

/** A tap or Back opened this tab: it starts afresh, as a page always has. */
function openFresh(deck: Deck, index: number): Deck {
  return {
    shown: index,
    wake: null,
    built: only(index),
    used: only(index),
    glided: only(-1),
    fresh: deck.fresh.map((n, i) => (deck.used[i] ? n + 1 : n)),
  }
}

/** Strips between the finger and the deck that scroll sideways (photos, chips), or null if the swipe isn't ours. */
function stripsUnder(target: EventTarget | null, deck: HTMLElement): HTMLElement[] | null {
  const strips: HTMLElement[] = []
  let node = target instanceof Element ? target : null
  while (node && node !== deck) {
    if (node.matches('input, textarea, select, [contenteditable="true"], [role="slider"], [data-no-glide]')) return null
    const style = window.getComputedStyle(node)
    if (style.position === 'fixed') return null
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 1) strips.push(node as HTMLElement)
    node = node.parentElement
  }
  // Sheets, the camera and the bottom bar sit outside the deck.
  return node === deck ? strips : null
}

/**
 * Home, Circles, Pacts and Dares, side by side. Swipe sideways and the next page follows the
 * finger, then glides into place.
 *
 * - The neighbours are built while the phone is idle and kept asleep (React's Activity: drawn,
 *   but hidden and with nothing running), so there is a real page to pull in from the first pixel.
 *   It is only woken once it has landed: waking a page mid-swipe made slower phones stutter.
 * - A page's own columns (Columns) go first: a swipe on the list opens the next one, and turns the
 *   page only at the last. A swipe that starts on the page's top (TabTop) always turns the page.
 * - Swiping back finds a page where you left it. Tapping a tab still opens it afresh, at the top.
 * - The finger moves one element (`track`) directly; React only runs when the page has turned.
 * - Touch events, like PullToRefresh, which takes downward pulls; this takes sideways ones.
 */
export default function TabDeck() {
  const pathname = usePathname()
  const router = useRouter()
  const queryClient = useQueryClient()
  const signedIn = useAuthStore((state) => !!state.user)
  const route = (TAB_HREFS as readonly string[]).indexOf(pathname || '')
  const [moving, startMove] = useTransition()
  const [deck, setDeck] = useState<Deck>(() => openFresh({ shown: 0, wake: null, built: [], used: [], glided: [], fresh: TAB_HREFS.map(() => 0) }, Math.max(0, route)))

  // The address changed and it wasn't our swipe (a swipe's own change is still `moving`).
  if (!moving && route !== -1 && route !== deck.shown) setDeck(openFresh(deck, route))

  const deckRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const panelRefs = useRef<(HTMLDivElement | null)[]>([])
  const landingRef = useRef<number | null>(null)
  // Goes up when new data has arrived, so sleeping pages are redrawn with it.
  const [news, setNews] = useState(0)
  const live = useRef({ deck, signedIn, router })
  useLayoutEffect(() => {
    live.current = { deck, signedIn, router }
  })

  // Turning the page swaps which panel sits in the page flow. Take the slide off and put the new
  // page at its own scroll position in the same frame, so nothing jumps.
  useLayoutEffect(() => {
    if (landingRef.current === null) return
    const y = landingRef.current
    landingRef.current = null
    clearSlide(deckRef.current, trackRef.current, panelRefs.current)
    window.scrollTo({ top: y, behavior: 'instant' })
  }, [deck.shown])

  useEffect(() => {
    if (!moving) setGlideTarget(null)
  }, [moving, deck.shown])
  useEffect(() => () => setGlideTarget(null), [])

  // Build the neighbours once the open page has settled.
  useEffect(() => {
    if (!signedIn) return
    const build = () =>
      startTransition(() =>
        setDeck((d) => {
          const built = d.built.map((on, i) => on || Math.abs(i - d.shown) === 1)
          return built.every((on, i) => on === d.built[i]) ? d : { ...d, built }
        }),
      )
    let idle = 0
    const timer = window.setTimeout(() => {
      // Not on iPhone Safari, which just builds them after the wait.
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(build, { timeout: 2000 })
      else build()
    }, 700)
    return () => {
      window.clearTimeout(timer)
      if (idle) window.cancelIdleCallback(idle)
    }
  }, [deck.shown, signedIn])

  // A sleeping page listens to nothing, so tell it when there's something new to draw. Without
  // this a neighbour built before its data came would slide in still showing its loading state.
  useEffect(() => {
    let timer = 0
    const redraw = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (deckRef.current?.dataset.gliding !== undefined || deckRef.current?.querySelector('.cp-cols[data-gliding]')) redraw()
        else startTransition(() => setNews((n) => n + 1))
      }, 400)
    }
    const stop = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'success') redraw()
    })
    return () => {
      stop()
      window.clearTimeout(timer)
    }
  }, [queryClient])

  useEffect(() => {
    const el = deckRef.current
    const track = trackRef.current
    if (!el || !track) return

    // Where each tab was left, for swiping back to it.
    const leftAt = TAB_HREFS.map(() => 0)
    let strips: HTMLElement[] | null = null
    let stripMovedAt = -Infinity
    let startX = 0
    let startY = 0
    let from = 0
    /** -1 the tab on the left, 1 the one on the right, 0 not swiping. */
    let side = 0
    let next: number | null = null
    /** Set while the swipe moves the page's columns, not the page. */
    let columns: ColumnMover | null = null
    let onTop = false
    let nextY = 0
    let x = 0
    let width = 1
    /** Where the finger was and when, by the phone's own clock: a busy moment on the page can't hide a flick. */
    let trail: { x: number; at: number }[] = []
    let finish: (() => void) | null = null

    const place = (to: number, ms = 0) => {
      x = to
      if (columns) {
        columns.place(to, ms)
        return
      }
      track.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.22, 1, 0.36, 1)` : 'none'
      track.style.transform = `translate3d(${to}px, 0, 0)`
    }

    const begin = (direction: 1 | -1) => {
      side = direction
      from = live.current.deck.shown
      next = null
      const mover = onTop ? undefined : columnsOf(TAB_HREFS[from])
      const column = mover?.begin(direction) ?? null
      if (mover && column !== null) {
        columns = mover
        width = column
        return
      }
      const to = from + direction
      next = to >= 0 && to < TAB_HREFS.length ? to : null
      width = el.clientWidth || window.innerWidth
      el.dataset.gliding = ''
      if (next === null) return
      const panel = panelRefs.current[next]
      if (!panel) return
      if (!panel.childElementCount) {
        const wake = next
        flushSync(() => setDeck((d) => ({ ...d, wake, built: withOn(d.built, wake) })))
      }
      panel.dataset.glided = ''
      panel.dataset.peek = direction === 1 ? 'right' : 'left'
      showAsleep(panel, true)
      const here = window.scrollY
      const deckTop = el.getBoundingClientRect().top + here
      // It may have got shorter since it was last open.
      nextY = Math.max(0, Math.min(leftAt[next], deckTop + panel.offsetHeight - window.innerHeight))
      panel.style.top = `${here - nextY}px`
      // A bar pinned to the screen (Home's) is pinned to its panel while the panel slides.
      pinBars(panel, nextY - deckTop)
      pinBars(panelRefs.current[from], here - deckTop)
    }

    const land = (turned: boolean) => {
      const to = next
      side = 0
      next = null
      if (columns) {
        const mover = columns
        columns = null
        mover.land(turned)
        return
      }
      if (turned && to !== null) {
        leftAt[from] = window.scrollY
        landingRef.current = nextY
        flushSync(() => {
          // `moving` stays true until the address has changed.
          startMove(() => live.current.router.push(TAB_HREFS[to], { scroll: false }))
          setDeck((d) => ({
            ...d,
            shown: to,
            wake: null,
            built: withOn(d.built, to),
            used: withOn(d.used, to),
            glided: withOn(d.glided, to),
          }))
        })
        return
      }
      const panel = to === null ? null : panelRefs.current[to]
      if (panel) {
        showAsleep(panel, false)
        if (!live.current.deck.glided[to!]) delete panel.dataset.glided
      }
      clearSlide(el, track, panelRefs.current)
      if (live.current.deck.wake !== null) setDeck((d) => ({ ...d, wake: null }))
    }

    const settle = (turned: boolean, speed: number) => {
      const goal = turned ? -side * width : 0
      if (turned && next !== null) setGlideTarget(TAB_HREFS[next])
      const distance = Math.abs(goal - x)
      if (distance < 1 || prefersReducedMotion()) {
        land(turned)
        return
      }
      const ms = Math.round(Math.max(SETTLE_MIN_MS, Math.min(SETTLE_MAX_MS, speed > 0.1 ? (distance / speed) * 1.6 : SETTLE_MAX_MS)))
      place(goal, ms)
      const timer = window.setTimeout(() => finish?.(), ms + 20)
      finish = () => {
        window.clearTimeout(timer)
        finish = null
        land(turned)
      }
    }

    // Any touch while a page is still gliding lands it first, so quick swipes chain and a tapped tab wins.
    const onAnyStart = () => finish?.()

    const onStart = (event: TouchEvent) => {
      if (side) return
      strips = null
      const touch = event.touches[0]
      if (event.touches.length !== 1 || !live.current.signedIn) return
      if (touch.clientX < EDGE_PX || touch.clientX > window.innerWidth - EDGE_PX) return
      // An overlay is open, or the page is zoomed in and being moved around.
      if (document.body.style.overflow === 'hidden' || (window.visualViewport?.scale ?? 1) > 1.01) return
      strips = stripsUnder(event.target, el)
      if (strips?.length && performance.now() - stripMovedAt < STRIP_REST_MS) strips = null
      onTop = event.target instanceof Element && event.target.closest('[data-tab-top]') !== null
      startX = touch.clientX
      startY = touch.clientY
      trail = [{ x: startX, at: event.timeStamp }]
    }

    const onMove = (event: TouchEvent) => {
      if (!strips) return
      const touch = event.touches[0]
      if (event.touches.length > 1) {
        strips = null
        if (side) settle(false, 0)
        return
      }
      const dx = touch.clientX - startX
      const dy = touch.clientY - startY
      if (!side) {
        if (Math.abs(dx) < DECIDE_PX && Math.abs(dy) < DECIDE_PX) return
        const direction = dx < 0 ? 1 : -1
        // A strip that can still move that way keeps the swipe; at its end, the page turns.
        const stripMoves = strips.some((s) => (direction === 1 ? s.scrollLeft + s.clientWidth < s.scrollWidth - 1 : s.scrollLeft > 1))
        if (!event.cancelable || stripMoves || Math.abs(dx) < Math.abs(dy) * 1.2) {
          strips = null
          return
        }
        begin(direction)
        // Start from under the finger, not from where it first touched.
        startX = touch.clientX
      }
      event.preventDefault()
      const moved = touch.clientX - startX
      trail.push({ x: touch.clientX, at: event.timeStamp })
      // Only ever towards the neighbour we opened: back past the start just closes it.
      const pulled = side === 1 ? Math.min(0, moved) : Math.max(0, moved)
      place(next === null && !columns ? Math.sign(pulled) * Math.min(EDGE_GIVE_MAX, Math.abs(pulled) * EDGE_GIVE) : Math.max(-width, Math.min(width, pulled)))
    }

    const onEnd = (event: TouchEvent) => {
      const ours = !!strips && !!side
      strips = null
      if (!ours) return
      const recent = trail.filter((p) => event.timeStamp - p.at < 100)
      const first = recent[0]
      const last = recent[recent.length - 1]
      // Pixels a millisecond, positive towards the neighbour. A finger that stopped first has no speed.
      const speed = first && last && last.at > first.at ? (-side * (last.x - first.x)) / (last.at - first.at) : 0
      const pulled = Math.abs(x)
      const flicked = speed > FLICK_PX_PER_MS && -side * (last.x - trail[0].x) > FLICK_MIN_PX
      const far = pulled > width * TURN_AT && speed > -FLICK_PX_PER_MS
      settle(event.type === 'touchend' && (next !== null || columns !== null) && (flicked || far), Math.abs(speed))
    }

    // Scroll events don't bubble, but they can be caught on the way down.
    const onStripScroll = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.scrollWidth > event.target.clientWidth + 1) stripMovedAt = performance.now()
    }

    document.addEventListener('touchstart', onAnyStart, { passive: true, capture: true })
    el.addEventListener('touchstart', onStart, { passive: true })
    // Not passive: once a swipe is ours the page must not scroll as well.
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd, { passive: true })
    el.addEventListener('touchcancel', onEnd, { passive: true })
    el.addEventListener('scroll', onStripScroll, { passive: true, capture: true })
    return () => {
      finish = null
      document.removeEventListener('touchstart', onAnyStart, { capture: true })
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
      el.removeEventListener('scroll', onStripScroll, { capture: true })
    }
  }, [startMove])

  return (
    <div ref={deckRef} id="main" className="cp-deck">
      <div ref={trackRef} className="cp-deck-track">
        {TAB_HREFS.map((href, index) => {
          const open = index === deck.shown
          const awake = open || index === deck.wake
          return (
            <div
              key={href}
              ref={(node) => {
                panelRefs.current[index] = node
              }}
              className="cp-deck-panel"
              data-glided={deck.glided[index] ? '' : undefined}
              // Not `inert`: turning it on or off restyles the whole page, and a sleeping page is display: none.
              aria-hidden={open ? undefined : true}
            >
              {deck.built[index] && <Panel key={deck.fresh[index]} index={index} open={open} awake={awake} news={awake ? 0 : news} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** `news` is only there to redraw a sleeping page; an open one keeps itself up to date. */
const Panel = memo(function Panel({ index, open, awake }: { index: number; open: boolean; awake: boolean; news: number }) {
  const Page = PAGES[index]
  const panel = useMemo(() => ({ href: TAB_HREFS[index], open }), [index, open])
  return (
    <Activity mode={awake ? 'visible' : 'hidden'}>
      <TabPanelContext.Provider value={panel}>
        <Suspense fallback={<div className="min-h-screen" />}>
          <Page />
        </Suspense>
      </TabPanelContext.Provider>
    </Activity>
  )
})

/** Shows a sleeping page as it was drawn, without waking it. Activity hides pages the same way (display: none). */
function showAsleep(panel: HTMLElement, on: boolean) {
  for (const child of Array.from(panel.children) as HTMLElement[]) {
    if (on) child.style.removeProperty('display')
    else child.style.setProperty('display', 'none', 'important')
  }
}

/** Set on the bars themselves: a CSS variable on the panel would restyle everything in it. */
function pinBars(panel: HTMLElement | null, top: number | null) {
  panel?.querySelectorAll<HTMLElement>('[data-tab-pinned]').forEach((bar) => {
    bar.style.top = top === null ? '' : `${top}px`
  })
}

function clearSlide(deck: HTMLElement | null, track: HTMLElement | null, panels: (HTMLElement | null)[]) {
  if (deck) delete deck.dataset.gliding
  if (track) {
    track.style.transition = 'none'
    track.style.transform = ''
  }
  panels.forEach((panel) => {
    if (!panel) return
    delete panel.dataset.peek
    panel.style.top = ''
    pinBars(panel, null)
  })
}
