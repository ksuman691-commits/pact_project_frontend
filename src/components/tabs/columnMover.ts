import type { TabHref } from '@/lib/tabGlide'

/**
 * What TabDeck needs from a page's columns to swipe them. TabDeck is the only thing that listens
 * to the finger; it asks the open page's columns first and turns the page when they're at an end.
 */
export interface ColumnMover {
  /** Lays out the column on that side (-1 left, 1 right). Its width, or null when there is none. */
  begin(direction: 1 | -1): number | null
  /** Moves the columns to `x` px, over `ms`. */
  place(x: number, ms: number): void
  /** The finger let go and everything has settled: on the next column, or back where it was. */
  land(turned: boolean): void
}

const movers = new Map<TabHref, ColumnMover>()

export function registerColumns(href: TabHref, mover: ColumnMover): () => void {
  movers.set(href, mover)
  return () => {
    if (movers.get(href) === mover) movers.delete(href)
  }
}

export function columnsOf(href: TabHref): ColumnMover | undefined {
  return movers.get(href)
}
