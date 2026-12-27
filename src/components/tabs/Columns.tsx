'use client'

import { Activity, startTransition, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { registerColumns } from './columnMover'
import { TabPanelContext } from './tabPanel'

const BUILD_AFTER_MS = 900

const withKey = <K,>(list: K[], key: K) => (list.includes(key) ? list : [...list, key])

/**
 * The lists behind a page's tabs ("Your move, In play, Done"), side by side. Swipe the list and the
 * next one follows the finger; at the last one the swipe turns the page instead (TabDeck decides).
 *
 * - `render(key, brief)`: `brief` is a column nobody has opened yet. Draw only what fills a screen;
 *   it's asked for again in full once it's open. Neighbours are built like that while the phone is
 *   idle and kept asleep, so there is something real to pull in from the first pixel.
 * - The tab row stays in view (TabTop), so a column opened by swipe or tap starts right under it.
 *   Swiping back finds a column where you left it.
 */
export default function Columns<K extends string>({ keys, current, onChange, render }: {
  /** Left to right, as in the tab row. */
  keys: K[]
  current: K
  onChange: (key: K) => void
  render: (key: K, brief: boolean) => ReactNode
}) {
  const { href, open } = useContext(TabPanelContext)
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const panels = useRef(new Map<K, HTMLDivElement>())
  const [built, setBuilt] = useState<K[]>([current])
  const [full, setFull] = useState<K[]>([current])
  const [glided, setGlided] = useState<K[]>([])
  const live = useRef({ keys, current, onChange })
  /** Where the page goes once the new column is in place. Null: it was a tap, not a swipe. */
  const landing = useRef<number | null>(null)
  const shown = useRef(current)
  const leftAt = useRef(new Map<K, number>())

  useLayoutEffect(() => {
    live.current = { keys, current, onChange }
  })

  // The open column changed. Swap it in, and keep the tab row where it was, in the same frame.
  useLayoutEffect(() => {
    if (shown.current === current) return
    shown.current = current
    const y = landing.current
    landing.current = null
    clear(rootRef.current, trackRef.current, panels.current)
    const root = rootRef.current
    if (!root) return
    const { stick, here } = measure(root)
    const to = y ?? Math.min(here, stick)
    // A short list can't scroll far enough to stay under the tab row by itself.
    root.style.minHeight = to >= stick - 1 && stick > 0 ? `${heightToReach(root, stick)}px` : ''
    if (Math.abs(window.scrollY - to) > 0.5) window.scrollTo({ top: to, behavior: 'instant' })
  }, [current])

  // Opened: draw all of it, once the page has settled.
  useEffect(() => {
    startTransition(() => {
      setBuilt((list) => withKey(list, current))
      setFull((list) => withKey(list, current))
    })
  }, [current])

  // Build the columns on either side while nothing else is going on.
  const at = keys.indexOf(current)
  const left = keys[at - 1] as K | undefined
  const right = at === -1 ? undefined : (keys[at + 1] as K | undefined)
  useEffect(() => {
    if (!open) return
    const build = () =>
      startTransition(() => setBuilt((list) => [left, right].reduce<K[]>((all, key) => (key === undefined ? all : withKey(all, key)), list)))
    let idle = 0
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(build, { timeout: 2000 })
      else build()
    }, BUILD_AFTER_MS)
    return () => {
      window.clearTimeout(timer)
      if (idle) window.cancelIdleCallback(idle)
    }
  }, [open, left, right])

  useLayoutEffect(() => {
    if (!href || !open) return
    let next: K | null = null
    let nextY = 0
    return registerColumns(href, {
      begin(direction) {
        const root = rootRef.current
        const { keys: all, current: from } = live.current
        const index = all.indexOf(from)
        const key = index === -1 ? undefined : all[index + direction]
        if (!root || key === undefined) return null
        next = key
        if (!panels.current.get(key)?.childElementCount) flushSync(() => setBuilt((list) => withKey(list, key)))
        const panel = panels.current.get(key)
        if (!panel) return null
        panel.dataset.glided = ''
        panel.dataset.peek = direction === 1 ? 'right' : 'left'
        showAsleep(panel, true)
        root.dataset.gliding = ''
        const { stick, here, top, below } = measure(root)
        // The page's name is still in view: stay put. Otherwise go to where that column was left.
        if (here < stick - 1) nextY = here
        else {
          const longest = top + panel.offsetHeight + below - window.innerHeight
          nextY = Math.max(stick, Math.min(leftAt.current.get(key) ?? stick, longest))
        }
        panel.style.top = `${here - nextY}px`
        return root.clientWidth || window.innerWidth
      },
      place(x, ms) {
        const track = trackRef.current
        if (!track) return
        track.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.22, 1, 0.36, 1)` : 'none'
        track.style.transform = `translate3d(${x}px, 0, 0)`
      },
      land(turned) {
        const key = next
        next = null
        if (key === null) return
        if (turned && live.current.keys.includes(key)) {
          leftAt.current.set(live.current.current, window.scrollY)
          landing.current = nextY
          flushSync(() => {
            setGlided((list) => withKey(list, key))
            live.current.onChange(key)
          })
          return
        }
        const panel = panels.current.get(key)
        if (panel) showAsleep(panel, false)
        clear(rootRef.current, trackRef.current, panels.current)
      },
    })
  }, [href, open])

  // One the page has open is always there, even if it isn't one of the tabs.
  const all = keys.includes(current) ? keys : [...keys, current]
  return (
    <div ref={rootRef} className="cp-cols">
      <div ref={trackRef} className="cp-cols-track">
        {all.map((key) => {
          const on = key === current
          return (
            <div
              key={key}
              ref={(node) => {
                if (node) panels.current.set(key, node)
                else panels.current.delete(key)
              }}
              className="cp-cols-panel"
              data-column={key}
              data-glided={glided.includes(key) ? '' : undefined}
              aria-hidden={on ? undefined : true}
            >
              {(on || built.includes(key)) && (
                <Activity mode={on ? 'visible' : 'hidden'}>
                  {/* One box, so showing a sleeping column is one style on one element. */}
                  <div>{render(key, !full.includes(key))}</div>
                </Activity>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Where things are on the page, in page pixels. `stick` is the scroll at which a list starts right under the tab row. */
function measure(root: HTMLElement) {
  const here = window.scrollY
  const top = root.getBoundingClientRect().top + here
  const header = root.closest('main')?.querySelector<HTMLElement>('[data-tab-top]')
  const row = header ? Math.max(0, header.getBoundingClientRect().height + (parseFloat(getComputedStyle(header).top) || 0)) : 0
  return { here, top, stick: Math.max(0, top - row), below: Math.max(0, document.documentElement.scrollHeight - top - root.offsetHeight) }
}

function heightToReach(root: HTMLElement, scroll: number) {
  // Without the old floor, or it would be counted in the space below.
  root.style.minHeight = ''
  const main = root.closest('main')
  const below = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0
  return Math.ceil(scroll + window.innerHeight - below - (root.getBoundingClientRect().top + window.scrollY))
}

/** Shows a sleeping column as it was drawn, without waking it. Activity hides them the same way (display: none). */
function showAsleep(panel: HTMLElement, on: boolean) {
  for (const child of Array.from(panel.children) as HTMLElement[]) {
    if (on) child.style.removeProperty('display')
    else child.style.setProperty('display', 'none', 'important')
  }
}

function clear(root: HTMLElement | null, track: HTMLElement | null, panels: Map<string, HTMLElement>) {
  if (root) delete root.dataset.gliding
  if (track) {
    track.style.transition = 'none'
    track.style.transform = ''
  }
  panels.forEach((panel) => {
    delete panel.dataset.peek
    panel.style.top = ''
  })
}
