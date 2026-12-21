'use client'

import { useEffect, useState } from 'react'

/**
 * How much of the screen's bottom the on-screen keyboard covers, and the height left above it.
 *
 * On phones the keyboard usually shrinks only the visual viewport: a sheet pinned to the
 * bottom stays under the keyboard, and the browser then slides the whole page up to show
 * the box being typed in, pushing the top of the sheet (the comments) off screen. A sheet
 * that sits at `bottom: inset` with at most `height` stays fully in view above the keyboard.
 */
export function useKeyboardInset(active = true): { inset: number; height: number | null } {
  const [state, setState] = useState<{ inset: number; height: number | null }>({ inset: 0, height: null })

  useEffect(() => {
    if (!active || typeof window === 'undefined' || !window.visualViewport) return
    const vv = window.visualViewport
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - (vv.offsetTop + vv.height)))
      // Below ~80 px it's a browser toolbar moving, not a keyboard.
      setState(inset > 80 ? { inset, height: Math.round(vv.height) } : { inset: 0, height: null })
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [active])

  return state
}
