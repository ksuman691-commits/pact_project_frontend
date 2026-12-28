'use client'

import { useEffect, useRef } from 'react'

// History steps left by overlays that just closed, popped together on the next
// tick. An overlay opening in the same tick (a picker handing over to the
// camera, or React Strict Mode remounting in development) takes over one of
// those steps instead of the pop landing on it and closing it straight away.
let pendingSteps = 0
let pendingTimer: number | null = null

// Overlays can sit inside each other (the dare proof screen opens the camera
// inside it). The step an overlay removes when it closes by itself must not count
// as Back for the one still open: that was closing the whole dare proof screen the
// moment you tapped "Use this", so the photo was never sent.
let ownPops = 0
let watching = false

// The browser takes a moment to go back. An overlay opening in between has to wait for it: a step
// added too early is jumped over, and closing that overlay later left the page altogether.
let goingBack = false
const waiting: (() => void)[] = []

function arrived() {
  goingBack = false
  waiting.splice(0).forEach((add) => add())
}

// Open overlays, oldest first. Back closes only the one on top: a question over a sheet goes
// back to the sheet, instead of both closing at once.
const open: symbol[] = []

function watchOwnPops() {
  if (watching) return
  watching = true
  window.addEventListener('popstate', () => {
    if (goingBack) arrived()
    if (ownPops > 0) window.setTimeout(() => (ownPops = Math.max(0, ownPops - 1)), 0)
  })
}

function schedulePop() {
  if (pendingTimer !== null) return
  pendingTimer = window.setTimeout(() => {
    const steps = pendingSteps
    pendingSteps = 0
    pendingTimer = null
    if (steps > 0 && window.history.state?.__overlay) {
      ownPops += 1
      goingBack = true
      window.history.go(-steps)
      // If the browser never says it went back, don't keep anyone waiting.
      window.setTimeout(() => goingBack && arrived(), 700)
    }
  }, 0)
}

/**
 * Close an overlay and then go somewhere else (a profile, a pact).
 *
 * Closing removes the overlay's history step with a Back, and that Back lands
 * a tick later. A navigation started in the same tap is cancelled by it, so a
 * row in a sheet looked like it did nothing (followers / following lists).
 * This waits for the Back to land, then navigates. With no overlay step on
 * top it navigates straight away.
 */
export function closeThenNavigate(close: () => void, navigate: () => void) {
  if (typeof window === 'undefined' || !window.history.state?.__overlay) {
    close()
    navigate()
    return
  }
  let done = false
  const finish = () => {
    if (done) return
    done = true
    window.removeEventListener('popstate', finish)
    navigate()
  }
  window.addEventListener('popstate', finish)
  // If the Back never comes (the overlay didn't own the step), still go.
  window.setTimeout(finish, 700)
  close()
}

/**
 * Makes the phone's back button (and the browser back gesture) close a
 * full-screen overlay instead of leaving the page underneath it.
 *
 * Opening pushes one history entry (copying the current state so Next's own
 * bookkeeping survives). Back pops it and closes the overlay. Closing the
 * overlay any other way (X button, swipe, finishing the last story) removes
 * the entry again so the history never gains stray steps.
 */
export function useBackToClose(isOpen: boolean, onClose: () => void) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return
    watchOwnPops()
    const me = Symbol('overlay')
    open.push(me)
    let owned = false
    const addStep = () => {
      owned = true
      if (pendingSteps > 0 && window.history.state?.__overlay) {
        pendingSteps -= 1
      } else {
        window.history.pushState({ ...(window.history.state || {}), __overlay: true }, '')
      }
    }
    if (goingBack) waiting.push(addStep)
    else addStep()

    const onPop = () => {
      // Our own clean-up step, not the person pressing Back.
      if (ownPops > 0 || open[open.length - 1] !== me) return
      owned = false
      closeRef.current()
    }
    window.addEventListener('popstate', onPop)

    return () => {
      window.removeEventListener('popstate', onPop)
      open.splice(open.indexOf(me), 1)
      if (waiting.includes(addStep)) waiting.splice(waiting.indexOf(addStep), 1)
      if (!owned || !window.history.state?.__overlay) return
      pendingSteps += 1
      schedulePop()
    }
  }, [isOpen])
}
