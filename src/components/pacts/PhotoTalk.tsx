'use client'

import { useQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import type { PactComment } from '@/components/CommentSection'
import { queryKeys } from '@/lib/queryKeys'
import { socialService } from '@/services/api'

const nameOf = (c: Pick<PactComment, 'full_name' | 'username'>) => String(c.full_name || c.username || 'Someone').trim().split(/\s+/)[0]

function Line({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <p className="line-clamp-3 break-words text-[14.5px] leading-[1.4] text-[var(--ink)]">
      <span className="font-extrabold">{name}</span> {children}
    </p>
  )
}

/** Under the photo on the pact page: what its poster wrote and the latest comments on that photo. It follows the swipe. */
export default function PhotoTalk({
  pactId,
  momentId,
  poster,
  note,
  count,
  pactCount,
  me,
  onOpen,
}: {
  pactId: number
  momentId: number
  poster: string
  note: string | null
  /** Comments on this photo, its note and replies included. */
  count: number
  /** Comments on the whole pact. */
  pactCount: number
  me?: number | null
  /** all: open every comment on the pact, not only this photo's. */
  onOpen: (all?: boolean) => void
}) {
  const { data } = useQuery({
    queryKey: [...queryKeys.pacts.comments(pactId), 'photo', momentId],
    queryFn: () => socialService.getComments(pactId, 0, 3, 'newest', null, momentId).then((response) => response.data as PactComment[]),
    staleTime: 30_000,
  })
  // The note has its own line; under it the two newest comments, in the order they were said.
  const latest = (data ?? []).filter((c) => c.proof_id == null).slice(0, 2).reverse()
  const said = (note ? 1 : 0) + latest.length
  return (
    <section aria-label="Comments on this photo" className="!mb-0 mt-2.5 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] px-4 py-3">
      {(note || latest.length > 0) && (
        <div className="mb-2.5 flex flex-col gap-1.5">
          {note && <Line name={poster}>{note}</Line>}
          {latest.map((c) => (
            <Line key={c.id} name={c.user_id === me ? 'You' : nameOf(c)}>
              {c.text}
              {Number(c.like_count ?? 0) > 0 && (
                <span className="ml-1.5 inline-flex items-center gap-0.5 align-middle text-[12px] font-bold text-[var(--muted)]">
                  <Heart className="size-3" fill="#E11D48" color="#E11D48" aria-label="Likes" />
                  {c.like_count}
                </span>
              )}
            </Line>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onOpen()} className="h-11 min-w-0 flex-1 truncate rounded-full border border-[var(--hairline)] bg-white px-4 text-left text-[14.5px] text-[var(--muted)]">
          Comment on this photo
        </button>
        {count > said ? (
          <button type="button" onClick={() => onOpen()} className="h-11 shrink-0 text-[14px] font-bold text-[var(--navy)]">
            View all {count}
          </button>
        ) : pactCount > count ? (
          <button type="button" onClick={() => onOpen(true)} className="h-11 shrink-0 text-[14px] font-bold text-[var(--navy)]">
            All {pactCount} on pact
          </button>
        ) : null}
      </div>
    </section>
  )
}
