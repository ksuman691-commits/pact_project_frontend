'use client'

import { useRef, useState } from 'react'
import { ArrowUpLeft, Clock3, Search, X } from 'lucide-react'

/** Each tab's colour, for the search box's icon, ring and Cancel. */
const TONE = {
  navy: { strong: 'var(--navy)', ring: 'rgba(31,58,147,0.16)', tint: '#E8ECF8' },
  circle: { strong: 'var(--circles)', ring: 'rgba(229,54,59,0.16)', tint: '#FDECEC' },
  dare: { strong: 'var(--ink)', ring: 'rgba(255,210,63,0.45)', tint: '#FFF6D6' },
} as const

function readRecent(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

function writeRecent(key: string, term: string): string[] {
  const t = term.trim()
  if (t.length < 2) return readRecent(key)
  const next = [t, ...readRecent(key).filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5)
  try {
    localStorage.setItem(key, JSON.stringify(next))
  } catch {
    /* private mode: no recent searches */
  }
  return next
}

/**
 * The search box on the Pacts and Circles pages, in the same style as "Find your people!":
 * a white pill with 16px text (iPhone Safari doesn't zoom), the tab's colour on the icon and
 * ring while searching, a clear button, and Cancel. Tapping it opens a tray under it with
 * recent searches and quick picks (your own pacts or circles), so it's never just an empty
 * box. The page filters its own list as you type; `resultCount` shows how many match.
 */
export default function PageSearch({
  value,
  onChange,
  tone,
  placeholder,
  activePlaceholder,
  label,
  storageKey,
  picks = [],
  picksTitle = 'Jump to',
  resultCount,
  noun = ['result', 'results'],
  trailing,
}: {
  value: string
  onChange: (next: string) => void
  tone: keyof typeof TONE
  placeholder: string
  activePlaceholder?: string
  label: string
  /** localStorage key for this page's recent searches. */
  storageKey: string
  /** Quick picks: tapping one searches for it. */
  picks?: string[]
  picksTitle?: string
  /** How many items match, shown under the box while searching. */
  resultCount?: number
  noun?: [string, string]
  /** Something beside the box (a filter button), hidden while searching. */
  trailing?: React.ReactNode
}) {
  const t = TONE[tone]
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [recent, setRecent] = useState<string[]>([])
  const active = open || value.trim().length > 0
  const showTray = open && value.trim().length === 0 && (recent.length > 0 || picks.length > 0)

  const pick = (text: string) => {
    onChange(text)
    setRecent(writeRecent(storageKey, text))
    setOpen(false)
    inputRef.current?.blur()
  }

  const cancel = () => {
    onChange('')
    setOpen(false)
    inputRef.current?.blur()
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <form
          role="search"
          className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full border bg-white px-4 transition-[box-shadow,border-color]"
          style={{ borderColor: active ? t.strong : 'var(--hairline)', boxShadow: active ? `0 0 0 4px ${t.ring}` : '0 1px 0 rgba(23,24,29,0.04)' }}
          onSubmit={(event) => {
            event.preventDefault()
            if (value.trim()) setRecent(writeRecent(storageKey, value))
            setOpen(false)
            inputRef.current?.blur()
          }}
        >
          <Search className="size-[18px] shrink-0" style={{ color: active ? t.strong : 'var(--muted)' }} strokeWidth={2.4} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={value}
            onFocus={() => {
              setRecent(readRecent(storageKey))
              setOpen(true)
            }}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
            onChange={(event) => onChange(event.target.value)}
            placeholder={active && activePlaceholder ? activePlaceholder : placeholder}
            aria-label={label}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] font-medium text-[var(--ink)] outline-none ring-0 placeholder:font-normal placeholder:text-[#7A7C83] focus:outline-none focus:ring-0 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {value && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange('')
                inputRef.current?.focus()
              }}
              aria-label="Clear search"
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#EFEAE0] text-[var(--muted)]"
            >
              <X className="size-3.5" strokeWidth={2.6} />
            </button>
          )}
        </form>
        {active ? (
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={cancel} className="shrink-0 px-1 text-[15px] font-bold" style={{ color: t.strong }}>
            Cancel
          </button>
        ) : (
          trailing
        )}
      </div>

      {value.trim().length > 0 && resultCount != null && (
        <p className="mt-2 px-1 text-[12.5px] font-bold text-[var(--muted)]" aria-live="polite">
          {resultCount === 0 ? `Nothing for “${value.trim()}” yet` : `${resultCount} ${resultCount === 1 ? noun[0] : noun[1]} for “${value.trim()}”`}
        </p>
      )}

      {showTray && (
        <div
          className="cp-sheet-rise absolute inset-x-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-[20px] border bg-white shadow-[0_18px_40px_-16px_rgba(23,24,29,0.35)]"
          style={{ borderColor: 'var(--hairline)' }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {recent.length > 0 && (
            <section className="px-2 pb-1 pt-3">
              <div className="mb-1 flex items-center justify-between px-2">
                <h3 className="text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-[var(--muted)]">Recent</h3>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem(storageKey)
                    } catch {
                      /* ignore */
                    }
                    setRecent([])
                  }}
                  className="text-[12.5px] font-bold"
                  style={{ color: t.strong }}
                >
                  Clear
                </button>
              </div>
              <ul>
                {recent.map((text) => (
                  <li key={text}>
                    <button type="button" onClick={() => pick(text)} className="flex w-full items-center gap-3 rounded-[12px] px-2 py-2.5 text-left hover:bg-[var(--paper)]">
                      <Clock3 className="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--ink)]">{text}</span>
                      <ArrowUpLeft className="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {picks.length > 0 && (
            <section className={`px-4 pb-4 ${recent.length > 0 ? 'border-t border-[var(--hairline)] pt-3' : 'pt-3.5'}`}>
              <h3 className="mb-2.5 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-[var(--muted)]">{picksTitle}</h3>
              <ul className="flex flex-wrap gap-2">
                {picks.slice(0, 8).map((text) => (
                  <li key={text}>
                    <button
                      type="button"
                      onClick={() => pick(text)}
                      className="h-9 max-w-[220px] truncate rounded-full px-3.5 text-[14px] font-bold text-[var(--ink)] transition active:scale-95"
                      style={{ background: t.tint }}
                    >
                      {text}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
