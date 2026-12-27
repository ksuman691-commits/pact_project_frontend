'use client'

import ProfileLink from '@/components/ProfileLink'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Globe, Heart, X } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from '@/components/Avatar'
import { pactCover } from '@/lib/pactCover'
import { pactService, suggestionService, type SuggestedPact } from '@/services/api'
import { useHideSuggestion, useSuggestions } from '@/hooks/useSuggestions'
import { countsWeeks, slotOf } from '@/lib/pactWhen'

function dayLine(pact: any): string {
  const total = Number(pact?.duration_days || 0)
  const day = Number(pact?.current_day ?? pact?.daysCurrent ?? 0)
  if (!day || day < 1) return total ? `Starts soon · ${total} days` : 'Starts soon'
  return slotOf(day, total, countsWeeks(pact))
}

/** Home "Suggested for you": a row of pacts to join, each with one line saying why it's here.
 * Everyone pacts, or followers-only pacts of people you follow; never circle, locked or paid ones (the server's rule zero). */
export default function SuggestedPacts() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data, isLoading } = useSuggestions('home')
  const hide = useHideSuggestion()
  const [joining, setJoining] = useState<number | null>(null)
  const [joined, setJoined] = useState<Set<number>>(new Set())
  const rowRef = useRef<HTMLDivElement>(null)
  const items = (data || []).filter((item) => item?.pact?.id != null)

  useEffect(() => {
    rowRef.current?.scrollTo({ left: 0 })
  }, [data])

  if (isLoading || items.length === 0) return null

  const open = (item: SuggestedPact) => {
    void suggestionService.event(Number(item.pact.id), 'open')
    router.push(`/pacts/${item.pact.id}`)
  }

  const join = async (item: SuggestedPact) => {
    const id = Number(item.pact.id)
    if (joining) return
    setJoining(id)
    try {
      await pactService.join(id)
      setJoined((prev) => new Set(prev).add(id))
      toast.success(item.pact.visibility === 'public' ? 'Joined. Your moments here are public.' : 'Joined.')
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
        queryClient.invalidateQueries({ queryKey: ['me-today'] }),
      ])
    } catch (error: any) {
      toast.error(error?.response?.data?.detail && typeof error.response.data.detail === 'string' ? error.response.data.detail : "Couldn't join. Try again.")
    } finally {
      setJoining(null)
    }
  }

  return (
    <section aria-labelledby="suggested-heading" className="mb-4">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="suggested-heading" className="text-[15px] font-extrabold tracking-[-0.01em] text-[var(--ink)]">Suggested for you</h2>
        <span className="text-[12.5px] font-semibold text-[var(--muted)]">Do it with them</span>
      </div>
      <div ref={rowRef} className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1">
        {items.map((item) => {
          const pact = item.pact
          const id = Number(pact.id)
          const cover = pactCover(pact)
          const name = pact.creator_full_name || (pact.creator_username ? `@${pact.creator_username}` : 'Someone')
          const isJoined = joined.has(id)
          return (
            <article key={id} className="relative w-[210px] shrink-0 snap-start overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-[var(--card)]">
              {/* Over the photo, as wide and as tall as it is, so the name can open the person and the rest the pact. */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex aspect-[4/5] items-end p-2.5">
                <ProfileLink username={pact.creator_username} className="pointer-events-auto flex min-w-0 items-center gap-2 text-white">
                  <Avatar name={name} avatarUrl={pact.creator_avatar_url || null} onFire={pact.creator_on_fire} size={26} />
                  <span className="min-w-0 truncate text-[12.5px] font-extrabold drop-shadow">{name}</span>
                </ProfileLink>
              </div>
              <button type="button" onClick={() => open(item)} className="block w-full text-left" aria-label={`Open ${pact.title}`}>
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-[var(--pacts-bg)]">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center px-4 text-center text-[15px] font-extrabold leading-tight text-[var(--ink)]">{pact.title}</div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent" aria-hidden="true" />
                  <span className="absolute left-2.5 top-2.5 flex h-6 items-center gap-1 rounded-full bg-black/45 px-2 text-[11px] font-extrabold text-white">
                    {pact.visibility === 'public' ? <Globe className="size-3" aria-hidden="true" /> : <Heart className="size-3" aria-hidden="true" />}
                    {pact.visibility === 'public' ? 'Everyone' : 'Followers'}
                  </span>
                </div>
                <div className="px-3 pt-2.5">
                  <p className="line-clamp-2 text-[13px] font-extrabold leading-snug text-[var(--ink)]">{pact.title}</p>
                  <p className="mt-0.5 text-[12px] font-semibold text-[var(--muted)]">{dayLine(pact)}</p>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] font-bold leading-snug text-[var(--navy)]">{item.reason}</p>
                </div>
              </button>
              <div className="px-3 pb-3 pt-2.5">
                {isJoined ? (
                  <Link href={`/pacts/${id}`} className="flex h-10 w-full items-center justify-center rounded-full border border-[var(--hairline)] text-[13px] font-extrabold text-[var(--ink)]">
                    Joined · Open
                  </Link>
                ) : pact.can_join ? (
                  <button
                    type="button"
                    onClick={() => void join(item)}
                    disabled={joining === id}
                    className="cp-inline flex h-10 w-full items-center justify-center rounded-full bg-[var(--navy)] text-[13px] font-extrabold text-white disabled:opacity-60 [--cp-r:20px] [--cp-inline-gap:2.5px] [--cp-inline-w:1.25px]"
                  >
                    {joining === id ? 'Joining…' : 'Do it with them'}
                  </button>
                ) : (
                  <button type="button" onClick={() => open(item)} className="flex h-10 w-full items-center justify-center rounded-full border border-[var(--hairline)] text-[13px] font-extrabold text-[var(--ink)]">
                    Watch
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => hide.mutate(id)}
                aria-label={`Not for me: hide ${pact.title}`}
                className="absolute right-1 top-1 flex size-11 items-center justify-center text-white"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-black/45">
                  <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
                </span>
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
