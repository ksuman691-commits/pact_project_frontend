'use client'

/**
 * One search for the whole app: people, public pacts and public circles, from Home's search
 * button (22 Dec 2026 look, https://claude.ai/artifact/SJtpTF16eBApZa9gLeUu3E board 5).
 * Full screen, so the keyboard never hides the results.
 *
 * Before you type: recent searches (kept on this device only), people from your circles you
 * don't follow yet, and pacts you can join. While you type: All / People / Pacts / Circles and
 * a list per kind, updated 180 ms after the last key; the part that matched is in navy, and
 * Follow or Join works right there.
 */
import { lockScroll } from '@/lib/scrollLock'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Clock, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Avatar from '@/components/Avatar'
import BodyPortal from '@/components/BodyPortal'
import { RowAction, SearchField, SearchList, SearchRow, SearchSection, SearchThumb } from '@/components/search/SearchParts'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import { useCirclePeople } from '@/hooks/useCirclePeople'
import { useCircles } from '@/hooks/useCircles'
import { useFollowing } from '@/hooks/useFollows'
import { useMyPacts } from '@/hooks/useMyPacts'
import { useQuickJoin } from '@/hooks/useQuickJoin'
import { useSuggestions } from '@/hooks/useSuggestions'
import { circleInitials } from '@/lib/circleInitials'
import { pactCover } from '@/lib/pactCover'
import { cleanTitle } from '@/lib/titleCase'
import { searchService, type SearchKind, type SearchResults } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import type { Per } from '@/lib/finishRule'
import { perOf, slotOf, slotShort } from '@/lib/pactWhen'

const RECENTS_KEY = 'cp:recent-searches:v1'
const MAX_RECENTS = 6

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

const first = (name?: string | null) => String(name || '').trim().split(/\s+/)[0] || ''
const members = (n: number) => (n === 1 ? '1 member' : `${n} members`)

/** "Isha · Day 2 of 30" */
function pactSub(owner: string | null, day: number | null | undefined, total: number | null | undefined, live = true, per: Per = false): string {
  const when = !live ? 'Ended' : day && total && day > 0 ? slotOf(day, total, per) : 'Starting soon'
  return [owner, when].filter(Boolean).join(' · ')
}

export default function GlobalSearchSheet({ isOpen, onClose, initialText = '', initialKind = 'all' }: { isOpen: boolean; onClose: () => void; initialText?: string; initialKind?: SearchKind }) {
  if (!isOpen) return null
  return <SearchBody onClose={onClose} initialText={initialText} initialKind={initialKind} />
}

function SearchBody({ onClose, initialText, initialKind }: { onClose: () => void; initialText: string; initialKind: SearchKind }) {
  const router = useRouter()
  const { user } = useAuthStore()
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(initialText)
  const [kind, setKind] = useState<SearchKind>(initialKind)
  const [recents, setRecents] = useState<string[]>(() => (typeof window === 'undefined' ? [] : readRecents()))
  const quick = useQuickJoin()
  useBackToClose(true, onClose)

  const query = text.trim().replace(/\s+/g, ' ')
  const debounced = useDebounced(query, 180)

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['global-search', debounced, kind],
    queryFn: async ({ signal }) => (await searchService.search(debounced, kind, 30, signal)).data as SearchResults,
    enabled: debounced.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  const results = debounced.length > 0 ? data : undefined
  const busy = query.length > 0 && (query !== debounced || isFetching)

  const following = useFollowing(user?.id)
  const followed = useMemo(() => new Set((((following.data as any)?.data ?? following.data ?? []) as any[]).map((p) => Number(p?.id ?? p?.user_id))), [following.data])
  const circles = useCircles()
  const myCircles = useMemo(() => new Set(((circles.data || []) as any[]).map((c) => Number(c.id))), [circles.data])
  const mine = useMyPacts()
  const myPacts = useMemo(() => new Map((((mine.data as any)?.data || []) as any[]).map((p) => [Number(p.id), p])), [mine.data])

  // Lock the page behind the sheet.
  useEffect(() => {
    const unlock = lockScroll()
    return () => {
      unlock()
    }
  }, [])

  const keep = (next: string[]) => {
    setRecents(next)
    writeRecents(next)
  }
  const remember = (q: string) => keep([q, ...recents.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, MAX_RECENTS))

  const open = (href: string) => {
    if (query) remember(query)
    closeThenNavigate(onClose, () => router.push(href))
  }

  const people = results?.people ?? []
  const pacts = results?.pacts ?? []
  const found = results?.circles ?? []
  const nothing = results && people.length + pacts.length + found.length === 0 && !busy

  const more = (k: SearchKind, n: number) =>
    kind === 'all' && n >= 5 ? (
      <button type="button" onClick={() => setKind(k)} className="-my-2 h-11 pl-4 text-[13px] font-bold text-[var(--navy)]">
        See all
      </button>
    ) : undefined

  const starts = (name?: string | null) => (name && name.toLowerCase().startsWith(debounced.replace(/^[#@]/, '').toLowerCase()) ? 0 : 1)
  // The kind whose best hit begins with what you typed goes first: "sum" is Suman before a pact with "summer" in it.
  const sections: { rank: number; node: ReactNode }[] = []
  if (pacts.length)
    sections.push({
      rank: starts(cleanTitle(pacts[0].title)),
      node: (
        <SearchSection key="pacts" title="Pacts" right={more('pacts', pacts.length)}>
          <SearchList>
            {pacts.map((p) => {
              const own = myPacts.get(p.id)
              const yours = p.is_mine ?? Boolean(own)
              const joinable = !yours && p.can_join === true
              return (
                <SearchRow
                  key={p.id}
                  lead={<SearchThumb url={pactCover(p) ?? pactCover(own)} text={p.status === 'active' && p.day ? slotShort(p.day, perOf(p) || perOf(own)) : cleanTitle(p.title).charAt(0).toUpperCase()} />}
                  title={cleanTitle(p.title)}
                  sub={pactSub(yours ? 'Yours' : first(p.creator?.full_name || p.creator?.username), p.day, p.total_days, p.status === 'active', perOf(p) || perOf(own))}
                  query={debounced}
                  onOpen={() => open(`/pacts/${p.id}`)}
                  action={
                    joinable ? (
                      <RowAction label="Join" doneLabel="Joined" name={p.title} done={quick.isDone('pact', p.id)} busy={quick.isBusy('pact', p.id)} onClick={() => void quick.joinPact(p.id)} />
                    ) : undefined
                  }
                />
              )
            })}
          </SearchList>
        </SearchSection>
      ),
    })
  if (people.length)
    sections.push({
      rank: Math.min(starts(people[0].full_name), starts(people[0].username)),
      node: (
        <SearchSection key="people" title="People" right={more('people', people.length)}>
          <SearchList>
            {people.map((p) => (
              <SearchRow
                key={p.id}
                lead={<Avatar name={p.full_name || p.username} avatarUrl={p.avatar_url} onFire={p.on_fire} size={46} />}
                title={p.full_name || p.username}
                sub={`@${p.username}`}
                query={debounced}
                onOpen={() => open(`/profile/${encodeURIComponent(p.username)}`)}
                action={
                  !following.isSuccess || followed.has(p.id) ? undefined : (
                    <RowAction label="Follow" doneLabel="Requested" name={p.full_name || p.username} done={quick.isDone('follow', p.id)} busy={quick.isBusy('follow', p.id)} onClick={() => void quick.follow(p.id)} />
                  )
                }
              />
            ))}
          </SearchList>
        </SearchSection>
      ),
    })
  if (found.length)
    sections.push({
      rank: starts(found[0].name),
      node: (
        <SearchSection key="circles" title="Circles" right={more('circles', found.length)}>
          <SearchList>
            {found.map((c) => {
              const inIt = myCircles.has(c.id)
              return (
                <SearchRow
                  key={c.id}
                  lead={<SearchThumb round tone="circle" url={c.photo_url} text={c.icon_emoji || circleInitials(c.name)} />}
                  title={c.name}
                  sub={[members(c.member_count), inIt ? "you're in it" : c.is_official ? 'by CirclePact' : 'open'].join(' · ')}
                  query={debounced}
                  onOpen={() => open(`/circles/${c.id}`)}
                  action={
                    !circles.isSuccess || (inIt && !quick.isDone('circle', c.id)) ? undefined : (
                      <RowAction label="Join" doneLabel="Joined" tone="circle" name={c.name} done={quick.isDone('circle', c.id)} busy={quick.isBusy('circle', c.id)} onClick={() => void quick.joinCircle(c.id, c.name)} />
                    )
                  }
                />
              )
            })}
          </SearchList>
        </SearchSection>
      ),
    })
  sections.sort((a, b) => a.rank - b.rank)

  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[80] flex flex-col bg-[var(--paper)] text-[var(--ink)]" role="dialog" aria-modal="true" aria-label="Search">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-1 pb-2 pl-4 pr-1.5 pt-[max(0.875rem,env(safe-area-inset-top))]">
            <SearchField
              ref={inputRef}
              autoFocus
              label="Search"
              value={text}
              onChange={(next) => {
                setText(next)
                if (!next) inputRef.current?.focus()
              }}
              onSubmit={() => {
                if (query) remember(query)
                inputRef.current?.blur()
              }}
              placeholder={kind === 'people' ? 'People' : kind === 'pacts' ? 'Pacts or #topics' : kind === 'circles' ? 'Circles' : 'People, pacts, circles'}
            />
            <button type="button" onClick={onClose} className="h-11 shrink-0 px-2.5 text-[13.5px] font-bold text-[var(--navy)]">
              Cancel
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {!query ? (
              <Landing recents={recents} onPick={setText} onKeep={keep} followed={following.isSuccess ? followed : null} myPactIds={myPacts} quick={quick} onOpen={open} />
            ) : (
              <>
                <div className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="tablist" aria-label="What to search">
                  {KIND_TABS.map(({ kind: k, label }) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={kind === k}
                      onClick={() => setKind(k)}
                      className={`flex h-10 shrink-0 items-center rounded-full border px-4 text-[13px] font-bold ${kind === k ? 'border-[var(--edge-btn)] bg-[var(--navy)] text-white' : 'border-[var(--hairline)] bg-white'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {isError && !results ? (
                  <Empty title="Search didn't load" body="Check your connection and try again." button="Try again" onClick={() => void refetch()} />
                ) : !results ? (
                  <div className="mt-4 overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="flex h-[66px] items-center gap-3 px-2.5">
                        <span className="pact-shimmer size-12 rounded-[14px]" />
                        <span className="flex-1">
                          <span className="pact-shimmer block h-3.5 w-2/3 rounded" />
                          <span className="pact-shimmer mt-2 block h-3 w-1/3 rounded" />
                        </span>
                      </div>
                    ))}
                  </div>
                ) : nothing ? (
                  <Empty title={`Nothing for “${debounced}”`} body={kind === 'all' ? 'Try a shorter word, a #topic or their username.' : `No ${kind} match that.`} button={kind === 'all' ? undefined : 'Search everything'} onClick={() => setKind('all')} />
                ) : (
                  <div className={`mt-3 flex flex-col gap-5 transition-opacity ${busy ? 'opacity-60' : ''}`} aria-live="polite" aria-busy={busy}>
                    {sections.map((s) => s.node)}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}

function Empty({ title, body, button, onClick }: { title: string; body: string; button?: string; onClick: () => void }) {
  return (
    <div className="flex flex-col items-center px-4 pt-10 text-center">
      <p className="break-words text-[17px] font-extrabold leading-tight tracking-[-0.0125em]">{title}</p>
      <p className="mt-1.5 text-[13px] text-[var(--muted)]">{body}</p>
      {button && (
        <button type="button" onClick={onClick} className="mt-5 h-11 rounded-full bg-[#ECEEF2] px-5 text-[13.5px] font-bold">
          {button}
        </button>
      )}
    </div>
  )
}

/** Before you type: something worth tapping, never a list of what search can do. */
function Landing({
  recents,
  onPick,
  onKeep,
  followed,
  myPactIds,
  quick,
  onOpen,
}: {
  recents: string[]
  onPick: (text: string) => void
  onKeep: (next: string[]) => void
  /** null until we know, so nobody you already follow flashes up. */
  followed: Set<number> | null
  myPactIds: Map<number, unknown>
  quick: ReturnType<typeof useQuickJoin>
  onOpen: (href: string) => void
}) {
  const circlePeople = useCirclePeople()
  const people = followed ? circlePeople.filter((p) => !followed.has(p.id)) : []
  const suggested = useSuggestions('home')
  const pacts = (suggested.data || []).map((s) => s.pact as any).filter((p) => p?.id != null && (p.can_join || quick.isDone('pact', Number(p.id))) && (!myPactIds.has(Number(p.id)) || quick.isDone('pact', Number(p.id)))).slice(0, 4)

  return (
    <div className="flex flex-col gap-5 pt-2">
      {recents.length > 0 && (
        <SearchSection
          title="Recent"
          right={
            <button type="button" onClick={() => onKeep([])} className="-my-2 h-11 pl-4 text-[13px] font-semibold text-[var(--muted)]">
              Clear
            </button>
          }
        >
          <ul className="-mt-1">
            {recents.slice(0, 4).map((r) => (
              <li key={r} className="flex h-11 items-center">
                <button type="button" onClick={() => onPick(r)} className="flex h-full min-w-0 flex-1 items-center gap-3 px-0.5 text-left">
                  <Clock className="size-[18px] shrink-0 text-[var(--muted)]" strokeWidth={2.1} aria-hidden="true" />
                  <span className="truncate text-[14px] font-semibold">{r}</span>
                </button>
                <button type="button" aria-label={`Remove ${r}`} onClick={() => onKeep(recents.filter((x) => x !== r))} className="-mr-3 flex size-11 shrink-0 items-center justify-center text-[var(--muted)]">
                  <X className="size-4" strokeWidth={2.3} />
                </button>
              </li>
            ))}
          </ul>
        </SearchSection>
      )}

      {people.length > 0 && (
        <SearchSection title="People in your circles">
          <ul className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4">
            {people.slice(0, 12).map((p) => {
              const asked = quick.isDone('follow', p.id)
              return (
                <li key={p.id} className="flex w-[108px] shrink-0 flex-col items-center rounded-[20px] border border-[var(--hairline)] bg-white px-2 pt-3.5">
                  <button type="button" onClick={() => onOpen(`/profile/${encodeURIComponent(p.username)}`)} aria-label={`${p.name}, in ${p.circle}`} className="flex w-full flex-col items-center">
                    <Avatar name={p.name} avatarUrl={p.avatarUrl} onFire={p.onFire} size={48} />
                    <span className="mt-2 w-full truncate text-center text-[13px] font-bold leading-snug">{first(p.name)}</span>
                    <span className="w-full truncate text-center text-[12.5px] text-[var(--muted)]">{p.circle}</span>
                  </button>
                  <button type="button" onClick={() => void quick.follow(p.id)} disabled={asked || quick.isBusy('follow', p.id)} aria-label={asked ? `Requested to follow ${p.name}` : `Follow ${p.name}`} className={`h-11 w-full text-[13px] font-bold ${asked ? 'text-[var(--muted)]' : 'text-[var(--navy)]'}`}>
                    {asked ? 'Requested' : 'Follow'}
                  </button>
                </li>
              )
            })}
          </ul>
        </SearchSection>
      )}

      {pacts.length > 0 && (
        <SearchSection title="Pacts you can join">
          <SearchList>
            {pacts.map((p) => {
              const id = Number(p.id)
              const day = Number(p.current_day ?? p.daysCurrent ?? 0)
              return (
                <SearchRow
                  key={id}
                  lead={<SearchThumb url={pactCover(p)} text={day ? slotShort(day, perOf(p)) : cleanTitle(p.title).charAt(0).toUpperCase()} />}
                  title={cleanTitle(p.title)}
                  sub={pactSub(first(p.creator_full_name || p.creator_username), day, Number(p.duration_days || 0), true, perOf(p))}
                  onOpen={() => onOpen(`/pacts/${id}`)}
                  action={<RowAction label="Join" doneLabel="Joined" name={p.title} done={quick.isDone('pact', id)} busy={quick.isBusy('pact', id)} onClick={() => void quick.joinPact(id, p.visibility === 'public')} />}
                />
              )
            })}
          </SearchList>
        </SearchSection>
      )}

      {recents.length === 0 && people.length === 0 && pacts.length === 0 && !suggested.isLoading && (
        <p className="px-0.5 pt-1 text-[13.5px] leading-relaxed text-[var(--muted)]">A friend&apos;s name, something you want to do, or a #topic.</p>
      )}
    </div>
  )
}

