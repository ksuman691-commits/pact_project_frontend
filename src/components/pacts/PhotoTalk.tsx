'use client'

import ProfileLink from '@/components/ProfileLink'
import { useQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import type { PactComment } from '@/components/CommentSection'
import Panel from '@/components/ui/Panel'
import { queryKeys } from '@/lib/queryKeys'
import { socialService } from '@/services/api'

const nameOf = (c: Pick<PactComment, 'full_name' | 'username'>) => String(c.full_name || c.username || 'Someone').trim().split(/\s+/)[0]

function Line({ name, username, children }: { name: string; username?: string | null; children: React.ReactNode }) {
  return (
    <p className="line-clamp-3 break-words text-[13px] leading-[1.4] text-[var(--ink)]">
      <ProfileLink username={username} className="cp-hit relative font-extrabold">{name}</ProfileLink> {children}
    </p>
  )
}

/** Under the photo (or text post) on the pact page: what its poster wrote and the latest comments on that photo. It follows the swipe. */
export default function PhotoTalk({
  pactId,
  momentId,
  text = false,
  poster,
  posterUsername,
  note,
  count,
  pactCount,
  me,
  video = false,
  onOpen,
}: {
  pactId: number
  momentId: number
  /** momentId is a text post, not a photo. */
  text?: boolean
  poster: string
  posterUsername?: string | null
  note: string | null
  /** Comments on this photo, its note and replies included. */
  count: number
  /** Comments on the whole pact. */
  pactCount: number
  me?: number | null
  video?: boolean
  /** all: open every comment on the pact, not only this photo's. */
  onOpen: (all?: boolean) => void
}) {
  const { data } = useQuery({
    queryKey: [...queryKeys.pacts.comments(pactId), text ? 'text' : 'photo', momentId],
    queryFn: () => socialService.getComments(pactId, 0, 3, 'newest', null, text ? null : momentId, text ? momentId : null).then((response) => response.data as PactComment[]),
    staleTime: 30_000,
  })
  // The note has its own line; under it the two newest comments, in the order they were said.
  const latest = (data ?? []).filter((c) => c.proof_id == null).slice(0, 2).reverse()
  const said = (note ? 1 : 0) + latest.length
  const more = 'flex min-h-11 shrink-0 items-center text-[12.5px] font-extrabold text-[var(--navy)]'
  return (
    <Panel
      tone="talk"
      title={count > 0 ? `Comments · ${count}` : 'Comments'}
      aside={
        count > said ? (
          <button type="button" onClick={() => onOpen()} className={more}>
            View all
          </button>
        ) : pactCount > count ? (
          <button type="button" onClick={() => onOpen(true)} className={more}>
            All {pactCount} on pact
          </button>
        ) : null
      }
    >
      <div className="px-3 py-3">
        {(note || latest.length > 0) && (
          <div className="mb-3 flex flex-col gap-1.5 px-1">
            {note && <Line name={poster} username={posterUsername}>{note}</Line>}
            {latest.map((c) => (
              <Line key={c.id} username={c.username} name={c.user_id === me ? 'You' : nameOf(c)}>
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
        <button type="button" onClick={() => onOpen()} className="h-11 w-full truncate rounded-full border border-[var(--hairline)] bg-[var(--card)] px-4 text-left text-[13px] text-[var(--muted)]">
          Comment on this {text ? 'post' : video ? 'video' : 'photo'}
        </button>
      </div>
    </Panel>
  )
}
