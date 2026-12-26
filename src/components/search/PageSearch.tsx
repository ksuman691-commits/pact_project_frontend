'use client'

/**
 * Search inside a tab (Pacts, Dares, Circles). At rest it's the box under the tab's top. Tapped,
 * the page gives way to a slim bar in the tab's colour with the box and Cancel, and a list under
 * it: what you'd most likely want first, then results as you type. Nothing found always offers
 * the next step. The bottom tabs stay. (22 Dec 2026, artifact SJtpTF16eBApZa9gLeUu3E board 6)
 */
import { lockScroll } from '@/lib/scrollLock'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import BodyPortal from '@/components/BodyPortal'
import GlobalSearchSheet from '@/components/search/GlobalSearchSheet'
import { SearchField, SearchList, SearchRow, SearchSection } from '@/components/search/SearchParts'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import type { SearchKind } from '@/services/api'

const TONE = {
  navy: { bar: 'var(--navy)', text: '#FFFFFF', button: 'var(--navy)', buttonText: '#FFFFFF' },
  circle: { bar: 'var(--circles)', text: '#FFFFFF', button: '#B42318', buttonText: '#FFFFFF' },
  dare: { bar: 'var(--dare)', text: 'var(--ink)', button: 'var(--ink)', buttonText: 'var(--dare)' },
} as const

export interface PageSearchItem {
  id: string | number
  title: string
  sub?: ReactNode
  href: string
  lead: ReactNode
  /** More words it can be found by (the other person's name). */
  words?: string
}

export interface PageSearchEmpty {
  title: string
  body: string
  /** The filled button; the search closes before it runs. */
  primary?: { label: string; run: () => void }
  /** Looks for the same words in the whole app. */
  everywhere?: { label: string; kind: SearchKind }
}

function readRecent(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

function writeRecent(key: string, term: string) {
  const t = term.trim()
  if (t.length < 2) return
  try {
    localStorage.setItem(key, JSON.stringify([t, ...readRecent(key).filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5)))
  } catch {
    /* private mode: no recent searches */
  }
}

interface PageSearchProps {
  tone: keyof typeof TONE
  placeholder: string
  label: string
  /** localStorage key for this page's recent searches. */
  storageKey: string
  items: PageSearchItem[]
  /** Shown before you type: the few you most likely came for. */
  suggested: { title: string; items: PageSearchItem[] }
  empty: (query: string) => PageSearchEmpty
  /** Something beside the box at rest (a sort button). */
  trailing?: ReactNode
  /** Part of a page with no gaps: a full-width row with a black line under it. `trailing` is then `tabCell`s. */
  flat?: boolean
}

export default function PageSearch(props: PageSearchProps) {
  const { placeholder, label, trailing, flat } = props
  const [open, setOpen] = useState(false)
  return (
    <div className={flat ? 'flex items-stretch border-b border-[var(--ink)] bg-white' : 'flex items-center gap-2'}>
      <button type="button" onClick={() => setOpen(true)} aria-label={label} className={`flex min-w-0 flex-1 items-center gap-2.5 bg-white text-left text-[#6B6D74] ${flat ? 'h-11 px-3 text-[15px]' : 'h-12 rounded-full border border-[var(--hairline)] px-4 text-[16px]'}`}>
        <Search className="size-5 shrink-0 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />
        <span className="truncate">{placeholder}</span>
      </button>
      {trailing}
      {open && <Open {...props} onClose={() => setOpen(false)} />}
    </div>
  )
}

function Open({ tone, placeholder, label, storageKey, items, suggested, empty, flat, onClose }: PageSearchProps & { onClose: () => void }) {
  const router = useRouter()
  const t = TONE[tone]
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [recent] = useState(() => readRecent(storageKey))
  const [everywhere, setEverywhere] = useState<SearchKind | null>(null)
  useBackToClose(true, onClose)

  useEffect(() => {
    const unlock = lockScroll()
    return () => {
      unlock()
    }
  }, [])

  const query = text.trim().replace(/\s+/g, ' ')
  const results = useMemo(() => {
    const q = query.toLowerCase()
    if (!q) return []
    // Titles that begin with it, then titles that contain it, then a person's name.
    const rank = (item: PageSearchItem) => {
      const title = item.title.toLowerCase()
      return title.startsWith(q) ? 0 : title.includes(q) ? 1 : (item.words || '').toLowerCase().includes(q) ? 2 : 3
    }
    return items
      .map((item) => ({ item, r: rank(item) }))
      .filter((x) => x.r < 3)
      .sort((a, b) => a.r - b.r)
      .map((x) => x.item)
  }, [items, query])

  const go = (href: string) => {
    writeRecent(storageKey, query)
    closeThenNavigate(onClose, () => router.push(href))
  }
  const rows = (list: PageSearchItem[]) => (
    <SearchList>
      {list.map((item) => (
        <SearchRow key={item.id} lead={item.lead} title={item.title} sub={item.sub} query={query} onOpen={() => go(item.href)} />
      ))}
    </SearchList>
  )
  const nothing = query && results.length === 0 ? empty(query) : null

  return (
    <BodyPortal>
      {/* Under the bottom tabs (z-40), which stay usable. */}
      <div className={`${flat ? 'cp-tight ' : ''}fixed inset-0 z-[39] flex flex-col bg-[var(--paper)] text-[var(--ink)]`} role="dialog" aria-label={label}>
        <div className={flat ? 'border-b border-[var(--ink)]' : 'rounded-b-[26px]'} style={{ background: t.bar }}>
          <div className="mx-auto flex max-w-2xl items-center gap-1 pb-3.5 pl-4 pr-1.5 pt-[max(0.875rem,env(safe-area-inset-top))]">
            <SearchField
              ref={inputRef}
              autoFocus
              ring={false}
              label={label}
              value={text}
              onChange={(next) => {
                setText(next)
                if (!next) inputRef.current?.focus()
              }}
              onSubmit={() => {
                writeRecent(storageKey, query)
                inputRef.current?.blur()
              }}
              placeholder={placeholder}
            />
            <button type="button" onClick={onClose} className="h-11 shrink-0 px-2.5 text-[15px] font-bold" style={{ color: t.text }}>
              Cancel
            </button>
          </div>
        </div>
        <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto overscroll-contain px-4 pb-[120px] pt-4">
          {nothing ? (
            <div className="flex flex-col items-center px-3 pt-4 text-center">
              <h2 className="break-words text-[20px] font-extrabold leading-[1.2] tracking-[-0.025em]">{nothing.title}</h2>
              <p className="mt-1.5 text-[14.5px] text-[var(--muted)]">{nothing.body}</p>
              <div className="mt-5 flex w-full max-w-sm flex-col gap-2">
                {nothing.primary && (
                  <button type="button" onClick={() => closeThenNavigate(onClose, nothing.primary!.run)} className="h-[52px] w-full truncate rounded-full px-5 text-[16px] font-bold active:scale-[0.98]" style={{ background: t.button, color: t.buttonText }}>
                    {nothing.primary.label}
                  </button>
                )}
                {nothing.everywhere && (
                  <button type="button" onClick={() => setEverywhere(nothing.everywhere!.kind)} className="h-[52px] w-full rounded-full bg-[#E8E2D4] px-5 text-[16px] font-bold active:scale-[0.98]">
                    {nothing.everywhere.label}
                  </button>
                )}
              </div>
            </div>
          ) : query ? (
            rows(results)
          ) : (
            <div className="flex flex-col gap-5">
              {suggested.items.length > 0 && <SearchSection title={suggested.title}>{rows(suggested.items)}</SearchSection>}
              {recent.length > 0 && (
                <SearchSection title="Recent">
                  <div className="flex flex-wrap gap-2">
                    {recent.map((r) => (
                      <button key={r} type="button" onClick={() => setText(r)} className="h-11 max-w-full truncate rounded-full border border-[var(--hairline)] bg-white px-4 text-[14.5px] font-semibold">
                        {r}
                      </button>
                    ))}
                  </div>
                </SearchSection>
              )}
            </div>
          )}
        </div>
      </div>
      <GlobalSearchSheet isOpen={everywhere !== null} onClose={() => setEverywhere(null)} initialText={query} initialKind={everywhere ?? 'all'} />
    </BodyPortal>
  )
}
