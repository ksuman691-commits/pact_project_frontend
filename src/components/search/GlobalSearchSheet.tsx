'use client'

/**
 * One search for the whole app (16 Dec 2026): people, public pacts and public circles,
 * from Home's search button. Full screen, so the keyboard never hides the results.
 *
 * Before you type: All / People / Pacts / Circles chips, your recent searches (kept on
 * this device only) and three tiles that say what each kind finds.
 * While you type: the icon on the left of the box takes turns popping a circle and a
 * pact, and results update as you go (GET /api/search, 180 ms after the last key).
 * After: in All, a section per kind (up to 5 each, "See all" opens that kind); the part
 * of each name that matched is in bold.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronRight, Clock, Search, User, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Avatar from '@/components/Avatar'
import BodyPortal from '@/components/BodyPortal'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import { cleanTitle } from '@/lib/titleCase'
import { searchService, type SearchCircle, type SearchKind, type SearchPact, type SearchPerson, type SearchResults } from '@/services/api'

const RECENTS_KEY = 'cp:recent-searches:v1'
const MAX_RECENTS = 6

/* ---------- Icons: the same shapes as the bottom nav, so Circles and Pacts look the same everywhere ---------- */

function CirclesGlyph({ size = 20, color = 'var(--circles)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
      <circle cx="9" cy="12" r="6" />
      <circle cx="15" cy="12" r="6" />
    </svg>
  )
}

function PactsGlyph({ size = 20, color = 'var(--pacts)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6z" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16.5 14c2.6.2 4.5 2.2 4.5 5" />
    </svg>
  )
}

/** Left of the box: a magnifier when idle; while you type or results load, a circle and a pact take turns popping. */
function SearchPulse({ busy }: { busy: boolean }) {
  return (
    <span className="relative flex size-7 shrink-0 items-center justify-center" aria-hidden="true">
      {busy ? (
        <>
          <span className="cp-search-pop absolute inset-0 flex items-center justify-center">
            <CirclesGlyph size={22} />
          </span>
          <span className="cp-search-pop cp-search-pop-late absolute inset-0 flex items-center justify-center">
            <PactsGlyph size={22} />
          </span>
          {/* Reduced motion: no popping, just the magnifier. */}
          <Search className="cp-search-still size-5 text-[var(--muted)]" strokeWidth={2.2} />
        </>
      ) : (
        <Search className="size-5 text-[var(--muted)]" strokeWidth={2.2} />
      )}
    </span>
  )
}

/* ---------- Helpers ---------- */

function readRecents(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY)
    const list = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENTS) : []
  } catch {
    return []
  }
}

function writeRecents(list: string[]) {
  try {
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(list.slice(0, MAX_RECENTS)))
  } catch {
    // Private mode: recents just aren't kept.
  }
}

/** The text with the first match of `query` in bold ink. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.replace(/^#/, '').trim()
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-extrabold text-[var(--ink)]">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  )
}

function useDebounced<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setOut(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return out
}

const KIND_TABS: { kind: SearchKind; label: string }[] = [
  { kind: 'all', label: 'All' },
  { kind: 'people', label: 'People' },
  { kind: 'pacts', label: 'Pacts' },
  { kind: 'circles', label: 'Circles' },
]

/* ---------- Rows ---------- */

const rowClass = 'flex min-h-[64px] w-full items-center gap-3 px-4 py-2 text-left transition active:bg-[var(--card-muted)]'

function PersonRow({ person, query, onOpen }: { person: SearchPerson; query: string; onOpen: (href: string) => void }) {
  return (
    <li>
      <button type="button" className={rowClass} onClick={() => onOpen(`/profile/${encodeURIComponent(person.username)}`)}>
        <Avatar name={person.full_name || person.username} avatarUrl={person.avatar_url} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-[var(--ink)]">
            <Highlight text={person.full_name || person.username} query={query} />
          </span>
          <span className="block truncate text-[13px] text-[var(--muted)]">
            @<Highlight text={person.username} query={query} />
          </span>
        </span>
      </button>
    </li>
  )
}

function pactLine(pact: SearchPact): string {
  const who = pact.creator ? `by ${(pact.creator.full_name || pact.creator.username || '').split(' ')[0]}` : null
  const when =
    pact.status === 'active'
      ? pact.day && pact.total_days && pact.day > 0
        ? `Day ${Math.min(pact.day, pact.total_days)} of ${pact.total_days}`
        : 'Starting soon'
      : 'Ended'
  const joined = pact.join_count > 0 ? `${pact.join_count} joined` : null
  const where = pact.circle_name ? `in ${pact.circle_name}` : null
  return [when, who, where, joined].filter(Boolean).join(' · ')
}

function PactRow({ pact, query, onOpen }: { pact: SearchPact; query: string; onOpen: (href: string) => void }) {
  const live = pact.status === 'active'
  return (
    <li>
      <button type="button" className={rowClass} onClick={() => onOpen(`/pacts/${pact.id}`)}>
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-[14px] ${live ? 'bg-[#E3EBFF]' : 'bg-[var(--card-muted)]'}`}>
          <PactsGlyph size={22} color={live ? 'var(--pacts-ink)' : 'var(--muted)'} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-[var(--ink)]">
            <Highlight text={cleanTitle(pact.title)} query={query} />
          </span>
          <span className="block truncate text-[13px] text-[var(--muted)]">{pactLine(pact)}</span>
        </span>
      </button>
    </li>
  )
}

function CircleRow({ circle, query, onOpen }: { circle: SearchCircle; query: string; onOpen: (href: string) => void }) {
  const [failed, setFailed] = useState(false)
  return (
    <li>
      <button type="button" className={rowClass} onClick={() => onOpen(`/circles/${circle.id}`)}>
        <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#FBE3E2] text-[22px]">
          {circle.photo_url && !failed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={circle.photo_url} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
          ) : circle.icon_emoji ? (
            <span aria-hidden="true">{circle.icon_emoji}</span>
          ) : (
            <CirclesGlyph size={22} color="var(--circles-deep)" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-[var(--ink)]">
            <Highlight text={circle.name} query={query} />
          </span>
          <span className="flex items-center gap-1.5 truncate text-[13px] text-[var(--muted)]">
            {circle.member_count === 1 ? '1 member' : `${circle.member_count} members`}
            {circle.is_official && <span className="rounded-full bg-[var(--navy)] px-1.5 py-px text-[11px] font-bold text-white">By CirclePact</span>}
          </span>
        </span>
      </button>
    </li>
  )
}

function Section({ title, icon, more, children }: { title: string; icon: ReactNode; more?: () => void; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="pb-1">
      <div className="flex items-center gap-2 px-4 pb-0.5 pt-3">
        {icon}
        <h3 className="flex-1 text-[14px] font-extrabold text-[var(--ink)]">{title}</h3>
        {more && (
          <button type="button" onClick={more} className="flex h-9 items-center gap-0.5 pl-3 text-[13.5px] font-bold text-[var(--navy)]">
            See all
            <ChevronRight className="size-4" strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul>{children}</ul>
    </div>
  )
}

/* ---------- The sheet ---------- */

export default function GlobalSearchSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null
  return <SearchBody onClose={onClose} />
}

function SearchBody({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<SearchKind>('all')
  const [recents, setRecents] = useState<string[]>(() => (typeof window === 'undefined' ? [] : readRecents()))
  useBackToClose(true, onClose)

  const query = text.trim().replace(/\s+/g, ' ')
  const debounced = useDebounced(query, 180)
  const typing = query !== debounced

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debounced, kind],
    queryFn: async ({ signal }) => (await searchService.search(debounced, kind, 30, signal)).data as SearchResults,
    enabled: debounced.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  const results = debounced.length > 0 ? data : undefined
  const busy = query.length > 0 && (typing || isFetching)

  // Lock the page behind the sheet.
  useEffect(() => {
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = before
    }
  }, [])

  const remember = (q: string) => {
    const next = [q, ...recents.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, MAX_RECENTS)
    setRecents(next)
    writeRecents(next)
  }

  const open = (href: string) => {
    if (query) remember(query)
    closeThenNavigate(onClose, () => router.push(href))
  }

  const pickKind = (k: SearchKind) => {
    setKind(k)
    inputRef.current?.focus()
  }

  const people = results?.people ?? []
  const pacts = results?.pacts ?? []
  const circles = results?.circles ?? []
  const nothing = results && people.length + pacts.length + circles.length === 0 && !busy
  const placeholder = kind === 'people' ? 'Search people' : kind === 'pacts' ? 'Search public pacts or #topics' : kind === 'circles' ? 'Search public circles' : 'Search people, pacts, circles'

  const list = useMemo(() => {
    if (!results) return null
    const show = (k: SearchKind) => kind === 'all' || kind === k
    const more = (k: SearchKind, n: number) => (kind === 'all' && n >= 5 ? () => setKind(k) : undefined)
    return (
      <>
        {show('people') && people.length > 0 && (
          <Section title="People" icon={<User className="size-4 text-[var(--ink)]" strokeWidth={2.4} aria-hidden="true" />} more={more('people', people.length)}>
            {people.map((p) => (
              <PersonRow key={`u${p.id}`} person={p} query={debounced} onOpen={open} />
            ))}
          </Section>
        )}
        {show('pacts') && pacts.length > 0 && (
          <Section title="Public pacts" icon={<PactsGlyph size={16} />} more={more('pacts', pacts.length)}>
            {pacts.map((p) => (
              <PactRow key={`p${p.id}`} pact={p} query={debounced} onOpen={open} />
            ))}
          </Section>
        )}
        {show('circles') && circles.length > 0 && (
          <Section title="Public circles" icon={<CirclesGlyph size={16} />} more={more('circles', circles.length)}>
            {circles.map((c) => (
              <CircleRow key={`c${c.id}`} circle={c} query={debounced} onOpen={open} />
            ))}
          </Section>
        )}
      </>
    )
    // open/remember only change with the query, which `debounced` already tracks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, kind, debounced])

  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[80] flex flex-col bg-[var(--paper)] text-[var(--ink)]" role="dialog" aria-modal="true" aria-label="Search">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-hidden">
          {/* Search box */}
          <div className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--card)] pl-3 pr-1 focus-within:border-[var(--navy)] focus-within:ring-2 focus-within:ring-[var(--navy)]/15">
              <SearchPulse busy={busy} />
              <span className="sr-only">Search</span>
              <input
                ref={inputRef}
                autoFocus
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={80}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (query) remember(query)
                    inputRef.current?.blur()
                  }
                }}
                placeholder={placeholder}
                className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--ink)] outline-none focus-visible:outline-none placeholder:text-[#7A7C83] [&::-webkit-search-cancel-button]:hidden"
              />
              {text && (
                <button
                  type="button"
                  onClick={() => {
                    setText('')
                    inputRef.current?.focus()
                  }}
                  aria-label="Clear"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--muted)]"
                >
                  <X className="size-[18px]" strokeWidth={2.4} />
                </button>
              )}
            </label>
            <button type="button" onClick={onClose} className="h-11 shrink-0 px-2 text-[15px] font-bold text-[var(--navy)]">
              Cancel
            </button>
          </div>

          {/* Kinds */}
          <div className="scrollbar-hide flex gap-2 overflow-x-auto px-4 pb-2" role="tablist" aria-label="What to search">
            {KIND_TABS.map(({ kind: k, label }) => {
              const on = kind === k
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => pickKind(k)}
                  className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold transition ${
                    on ? 'bg-[var(--ink)] text-white' : 'border border-[var(--hairline)] bg-[var(--card)] text-[var(--ink)]'
                  }`}
                >
                  {k === 'people' && <User className="size-4" strokeWidth={2.4} aria-hidden="true" />}
                  {k === 'pacts' && <PactsGlyph size={16} color={on ? '#FFFFFF' : 'var(--pacts)'} />}
                  {k === 'circles' && <CirclesGlyph size={16} color={on ? '#FFFFFF' : 'var(--circles)'} />}
                  {label}
                </button>
              )
            })}
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain border-t border-[var(--hairline)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {!query ? (
              <>
                {recents.length > 0 && (
                  <div role="group" aria-label="Recent searches" className="pt-3">
                    <div className="flex items-center px-4 pb-1">
                      <h3 className="flex-1 text-[14px] font-extrabold text-[var(--ink)]">Recent</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setRecents([])
                          writeRecents([])
                        }}
                        className="h-9 pl-3 text-[13.5px] font-bold text-[var(--navy)]"
                      >
                        Clear
                      </button>
                    </div>
                    <ul>
                      {recents.map((r) => (
                        <li key={r} className="flex items-center">
                          <button type="button" onClick={() => setText(r)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-4 text-left">
                            <Clock className="size-[18px] shrink-0 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />
                            <span className="truncate text-[15px]">{r}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${r}`}
                            onClick={() => {
                              const next = recents.filter((x) => x !== r)
                              setRecents(next)
                              writeRecents(next)
                            }}
                            className="flex size-11 shrink-0 items-center justify-center text-[var(--muted)]"
                          >
                            <X className="size-4" strokeWidth={2.4} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="px-4 pt-4">
                  <h3 className="pb-2 text-[14px] font-extrabold text-[var(--ink)]">Find</h3>
                  <div className="grid gap-2">
                    {(
                      [
                        { k: 'people' as const, title: 'People', line: 'Friends by name or @username', icon: <User className="size-5 text-[var(--ink)]" strokeWidth={2.2} aria-hidden="true" />, tint: 'bg-[var(--card-muted)]' },
                        { k: 'pacts' as const, title: 'Public pacts', line: 'Pacts open to everyone, by title or #topic', icon: <PactsGlyph size={20} />, tint: 'bg-[#E3EBFF]' },
                        { k: 'circles' as const, title: 'Public circles', line: 'Circles anyone can find and ask to join', icon: <CirclesGlyph size={20} />, tint: 'bg-[#FBE3E2]' },
                      ]
                    ).map((tile) => (
                      <button
                        key={tile.k}
                        type="button"
                        onClick={() => pickKind(tile.k)}
                        className="flex min-h-[60px] items-center gap-3 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] px-3 text-left transition active:scale-[0.99]"
                      >
                        <span className={`flex size-10 shrink-0 items-center justify-center rounded-[12px] ${tile.tint}`}>{tile.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold">{tile.title}</span>
                          <span className="block truncate text-[13px] text-[var(--muted)]">{tile.line}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-[var(--muted)]" strokeWidth={2.4} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : !results ? (
              <ul className="px-4 pt-3" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <li key={i} className="flex items-center gap-3 py-2.5">
                    <span className="pact-shimmer size-11 rounded-[14px]" />
                    <span className="flex-1">
                      <span className="pact-shimmer block h-3.5 w-2/3 rounded" />
                      <span className="pact-shimmer mt-2 block h-3 w-1/3 rounded" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : nothing ? (
              <div className="flex flex-col items-center px-8 pt-14 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-[var(--card-muted)]">
                  <Search className="size-6 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <p className="mt-4 text-[16px] font-bold">Nothing for “{debounced}”</p>
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  {kind === 'all' ? 'Try a shorter word, a #topic or someone’s @username.' : 'Try All, or a shorter word.'}
                </p>
                {kind !== 'all' && (
                  <button type="button" onClick={() => pickKind('all')} className="mt-4 h-10 rounded-full border border-[var(--hairline)] bg-[var(--card)] px-4 text-[14px] font-bold">
                    Search everything
                  </button>
                )}
              </div>
            ) : (
              <div className={busy ? 'opacity-70 transition-opacity' : 'transition-opacity'} aria-live="polite">
                {list}
              </div>
            )}
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}
