/**
 * Stops the page behind an overlay from scrolling. Call it when the overlay opens; call what it
 * returns when it closes.
 *
 * Counted, not saved and restored: each overlay used to put back the value it found when it
 * opened. Two that opened together (the camera and its sheet) and closed in another order put
 * back "hidden" with nothing open, and no page scrolled until the app was reloaded.
 */
let locks = 0

export function lockScroll(): () => void {
  locks += 1
  document.body.style.overflow = 'hidden'
  let released = false
  return () => {
    if (released) return
    released = true
    locks -= 1
    if (locks === 0) document.body.style.overflow = ''
  }
}
