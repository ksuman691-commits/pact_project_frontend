'use client';

import ProfileLink from './ProfileLink';
import { Heart } from 'lucide-react';
import { type MomentQuestion } from '@/services/api';
import { useAuthStore } from '@/store/auth';
import type { PhotoComment } from '@/components/PactGallery';
import MomentQuestionCard from '@/components/MomentQuestionCard';

const INK = '#20232B';
const MUTED = '#5B5E6B';

type Person = { user_id: number; username: string; full_name?: string | null; avatar_url?: string | null; on_fire?: boolean | null };
export type CardTopComment = Person & {
  id: number;
  /** The photo it was written under. */
  moment_id?: number | null;
  text: string;
  like_count?: number;
  is_creator?: boolean;
  creator_reply?: (Person & { id: number; text: string }) | null;
};

const first = (p: { full_name?: string | null; username?: string | null }) =>
  String(p.full_name || p.username || 'Someone').trim().split(/\s+/)[0];

/**
 * Under the photo on a feed card: the poster's question, the top comment with the
 * creator's reply, "View all N comments" and when the photo went up. Commenting happens in the sheet.
 */
export default function CardConversation({
  pactId,
  creatorName,
  creatorId,
  question: pactQuestion,
  photo = null,
  topComment: pactTop,
  commentCount,
  pactCommentCount = 0,
  onOpenComments,
  postedAgo,
}: {
  pactId: number;
  creatorName: string;
  creatorId?: number | null;
  question?: MomentQuestion | null;
  /** The photo on screen, when the server counts comments per photo: its note, and what people said about it. */
  photo?: { id: number; poster: string; posterUsername?: string | null; note: string | null; latest: PhotoComment | null } | null;
  topComment?: CardTopComment | null;
  /** Comments on the photo on screen (or on the pact, without one). */
  commentCount: number;
  /** Comments on the whole pact. */
  pactCommentCount?: number;
  /** all: start on every comment on the pact. */
  onOpenComments: (all?: boolean) => void;
  /** "1 hour ago": when the photo on screen went up, as the card's last line. */
  postedAgo?: string | null;
}) {
  const { user } = useAuthStore();
  const isCreator = user?.id != null && creatorId != null && Number(user.id) === Number(creatorId);
  const creatorFirst = creatorName.split(/\s+/)[0] || 'them';

  // The pact's most-liked comment shows only under the photo it's about; otherwise that photo's newest one.
  const topComment: CardTopComment | null | undefined = photo ? (pactTop && pactTop.moment_id === photo.id ? pactTop : photo.latest) : pactTop;
  const question = pactQuestion && (!photo || pactQuestion.proof_id === photo.id) ? pactQuestion : null;
  const reply = topComment?.creator_reply ?? null;
  const said = (photo?.note ? 1 : 0) + (topComment ? 1 : 0) + (photo && reply ? 1 : 0);

  return (
    <div className="px-3 pt-2.5" onClick={(event) => event.stopPropagation()}>
      {question && (
        <MomentQuestionCard pactId={pactId} question={question} askerName={isCreator ? 'You' : creatorFirst} compact isAsker={isCreator} onAnswer={() => onOpenComments()} />
      )}

      {photo?.note && (
        <div className="line-clamp-3 break-words px-1 text-[13px] leading-[1.4]" style={{ color: INK }}>
          <ProfileLink username={photo.posterUsername} className="cp-hit relative font-extrabold">{photo.poster}</ProfileLink> {photo.note}
        </div>
      )}
      {topComment && (
        <div className={`px-1 text-[13px] leading-[1.35] ${photo?.note ? 'pt-1' : 'pt-2.5'}`} style={{ color: INK }}>
          <ProfileLink username={topComment.username} className="cp-hit relative font-extrabold">{Number(user?.id) === topComment.user_id ? 'You' : first(topComment)}</ProfileLink>{' '}
          <span className="break-words">{topComment.text}</span>
          {Number(topComment.like_count ?? 0) > 0 && (
            <span className="ml-1.5 inline-flex items-center gap-0.5 align-middle text-[12px] font-bold" style={{ color: MUTED }}>
              <Heart className="size-3" fill="#FF3B5C" color="#FF3B5C" aria-hidden="true" />
              {topComment.like_count}
            </span>
          )}
        </div>
      )}
      {reply && (
        <div className="px-1 pt-0.5 text-[12.5px] leading-[1.35]" style={{ color: '#3E4150' }}>
          <ProfileLink username={reply.username} className="cp-hit relative font-extrabold" style={{ color: INK }}>{isCreator ? 'You' : first(reply)}</ProfileLink>{' '}
          <span className="mr-1 inline-block rounded-[6px] bg-[#E9EEF8] px-1.5 text-[10.5px] font-extrabold text-[#243B70] align-middle">Creator</span>
          <span className="break-words">{reply.text}</span>
        </div>
      )}
      {commentCount > (photo ? said : topComment ? 1 : 0) ? (
        <button type="button" onClick={() => onOpenComments()} className="-my-1 flex min-h-11 items-center px-1 text-[12.5px] font-bold" style={{ color: MUTED }}>
          {commentCount === 1 ? 'View 1 comment' : `View all ${commentCount} comments`}
        </button>
      ) : photo && pactCommentCount > commentCount ? (
        <button type="button" onClick={() => onOpenComments(true)} className="-my-1 flex min-h-11 items-center px-1 text-[12.5px] font-bold" style={{ color: MUTED }}>
          {pactCommentCount === 1 ? 'View 1 comment on this pact' : `View all ${pactCommentCount} comments on this pact`}
        </button>
      ) : null}

      {postedAgo && (
        <div className="px-1 pb-1 pt-1 text-[11.5px] font-medium" style={{ color: MUTED }}>
          {postedAgo}
        </div>
      )}
    </div>
  );
}
