'use client';

import ProfileLink from '@/components/ProfileLink';
import { MarkTicker } from '@/components/brand/CircleMark';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Camera, Heart, RotateCw, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/auth';
import { usePactComments } from '@/hooks/useFeedQueries';
import { queryKeys } from '@/lib/queryKeys';
import { socialService, type MomentQuestion } from '@/services/api';
import MomentQuestionCard from '@/components/MomentQuestionCard';
import UserAvatarLink from '@/components/UserAvatarLink';
import { parseApiDate } from '@/lib/dareCountdown';
import MomentGif from '@/components/MomentGif';
import WatcherReportSheet from '@/components/WatcherReportSheet';
import { slot } from '@/lib/pactWhen';

const INK = '#20232B';
const MUTED = '#5F6572';
const NAVY = '#243B70';
const LIKE_RED = '#E11D48';
const LINE = '#CDD1D8';

export interface PactComment {
  id: number;
  user_id: number;
  username?: string;
  full_name?: string | null;
  avatar_url?: string | null;
  on_fire?: boolean | null;
  text: string;
  created_at?: string;
  parent_id?: number | null;
  like_count?: number;
  liked_by_me?: boolean;
  reply_count?: number;
  is_creator?: boolean;
  /** The day of the moment this comment is about (null on older comments). */
  day_number?: number | null;
  /** How the commenter answered that day's question, for "voted Hill". */
  answer_label?: string | null;
  /** Set when this is the note someone added to a photo or video while posting it. */
  proof_id?: number | null;
  /** The photo or video it was written under; null when it's about the whole pact. */
  moment_id?: number | null;
  /** The text post it was written under. */
  text_id?: number | null;
  /** The GIF they added with it (lib/gifs.ts). */
  gif?: string | null;
  /** Creator only: this commenter paid to watch, so they can be reported. */
  reportable_watcher?: boolean;
  watcher_report_count?: number;
  can_report_again_at?: string | null;
  liked_by_preview?: { user_id: number; username: string; full_name?: string | null; avatar_url?: string | null; on_fire?: boolean | null } | null;
}

/** The photo, video or text post whose comments are open. */
export type CommentPhoto = { id: number; /** A text post; otherwise a photo or video. */ kind?: 'text'; /** Its comments, note and replies included. */ count: number; /** "Aniket's photo · Day 0" */ label: string; /** Start on every comment on the pact. */ all?: boolean };

type Sort = 'top' | 'newest';
type ReplyTarget = { id: number; name: string; text: string };

/** "now", "5m", "3h", "2d", "3w": the short form people expect next to a comment. */
export function shortAgo(raw?: string): string {
  const at = parseApiDate(raw);
  if (!at) return '';
  const seconds = Math.max(0, (Date.now() - at.getTime()) / 1000);
  if (seconds < 60) return 'now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d`;
  return `${Math.floor(seconds / (86400 * 7))}w`;
}

const nameOf = (c: Pick<PactComment, 'full_name' | 'username'>) => c.full_name || c.username || 'Someone';
const firstName = (value: string) => String(value || '').trim().split(/\s+/)[0] || 'them';

/** A leading @Name reads as a mention. */
function CommentText({ text }: { text: string }) {
  const match = text.match(/^(@\S+)(\s[\s\S]*)?$/);
  return (
    <p className="mt-px whitespace-pre-wrap break-words text-[13px] leading-[1.38]" style={{ color: INK }}>
      {match ? (
        <>
          <span className="font-extrabold" style={{ color: NAVY }}>{match[1]}</span>
          {match[2] ?? ''}
        </>
      ) : (
        text
      )}
    </p>
  );
}

function CommentRow({
  comment,
  pactId,
  me,
  small = false,
  highlighted,
  onReply,
  onChanged,
  onDeleted,
  likeOverride,
  onLike,
  weekly = false,
}: {
  comment: PactComment;
  pactId: number;
  me?: number;
  small?: boolean;
  highlighted: boolean;
  onReply: (comment: PactComment) => void;
  onChanged: () => void;
  onDeleted: (comment: PactComment) => void;
  likeOverride?: { liked: boolean; count: number };
  onLike: (comment: PactComment, next: boolean) => void;
  weekly?: boolean;
}) {
  const own = me != null && comment.user_id === me;
  const name = own ? 'You' : nameOf(comment);
  const liked = likeOverride ? likeOverride.liked : Boolean(comment.liked_by_me);
  const count = likeOverride ? likeOverride.count : Number(comment.like_count ?? 0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true);
    setDeleting(true);
    try {
      await socialService.deleteComment(pactId, comment.id);
      onDeleted(comment);
      onChanged();
    } catch {
      toast.error("Couldn't delete that. Try again.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const likedBy = own && comment.liked_by_preview ? comment.liked_by_preview : null;
  const [reportOpen, setReportOpen] = useState(false);
  const reportedAt = comment.watcher_report_count ?? 0;
  const againAt = comment.can_report_again_at ? parseApiDate(comment.can_report_again_at) : null;
  const reportLocked = reportedAt > 0 && againAt != null && againAt.getTime() > Date.now();

  return (
    <div
      id={`comment-${comment.id}`}
      className="flex items-start gap-2.5 rounded-[14px] px-2 py-1.5 transition-colors duration-700"
      style={{ background: highlighted ? '#E9EEF8' : 'transparent' }}
    >
      <div className="shrink-0 pt-0.5">
        <UserAvatarLink name={nameOf(comment)} avatarUrl={comment.avatar_url} onFire={comment.on_fire} username={comment.username} size={small ? 24 : 32} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <ProfileLink username={comment.username} className="cp-hit relative text-[12.5px] font-extrabold" style={{ color: INK }}>{name}</ProfileLink>
          {comment.is_creator && (
            <span className="rounded-[6px] px-1.5 py-px text-[10.5px] font-extrabold tracking-[0.04em]" style={{ background: '#E9EEF8', color: NAVY }}>CREATOR</span>
          )}
          <span className="text-[12.5px]" style={{ color: MUTED }}>
            {comment.proof_id != null && (
              <Camera className="mr-1 inline size-[13px] -translate-y-px" strokeWidth={2.2} role="img" aria-label="Posted with a photo or video" />
            )}
            {comment.answer_label ? `voted ${comment.answer_label} · ` : ''}
            {comment.day_number != null ? `${slot(comment.day_number, weekly)} · ` : ''}
            {shortAgo(comment.created_at)}
          </span>
        </div>
        {comment.text && <CommentText text={comment.text} />}
        {comment.gif && <MomentGif name={comment.gif} size={64} className="my-1" />}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={() => onReply(comment)} className="-my-3 min-h-11 py-3 text-[12.5px] font-bold" style={{ color: MUTED }}>
            Reply
          </button>
          {own && (
            // Only the author gets this (the server enforces it too). First tap arms it, second tap deletes.
            <button
              type="button"
              onClick={() => void remove()}
              disabled={deleting}
              aria-label={confirmDelete ? 'Tap again to delete this comment' : 'Delete comment'}
              className="-my-3 flex min-h-11 items-center gap-1 py-3 text-[12.5px] font-bold disabled:opacity-50"
              style={{ color: confirmDelete ? '#B3261E' : MUTED }}
            >
              <Trash2 className="size-[15px]" strokeWidth={2} aria-hidden="true" />
              {confirmDelete && <span>{(comment.reply_count ?? 0) > 0 ? 'Delete with replies?' : comment.proof_id != null ? 'Remove from photo too?' : 'Delete?'}</span>}
            </button>
          )}
          {comment.reportable_watcher && !own && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              disabled={reportLocked}
              className="-my-3 min-h-11 py-3 text-[12.5px] font-bold disabled:opacity-60"
              style={{ color: reportLocked ? MUTED : '#B3261E' }}
            >
              {reportLocked ? 'Reported' : 'Report'}
            </button>
          )}
          {likedBy && (
            <span className="flex items-center gap-1.5 text-[12.5px]" style={{ color: MUTED }}>
              <UserAvatarLink name={nameOf(likedBy)} avatarUrl={likedBy.avatar_url} onFire={likedBy.on_fire} username={likedBy.username} size={16} />
              <span><ProfileLink username={likedBy.username} className="font-bold">{firstName(nameOf(likedBy))}</ProfileLink> liked this</span>
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onLike(comment, !liked)}
        aria-label={liked ? `Unlike, ${count}` : `Like, ${count}`}
        aria-pressed={liked}
        className="-my-1.5 -mr-1 flex min-h-11 min-w-10 shrink-0 flex-col items-center justify-center gap-0.5 transition active:scale-90"
      >
        <Heart className="size-[15px]" strokeWidth={2} fill={liked ? LIKE_RED : 'none'} style={{ color: liked ? LIKE_RED : MUTED }} />
        {count > 0 && <span className="text-[11px] font-bold" style={{ color: liked ? LIKE_RED : MUTED }}>{count}</span>}
      </button>
      {reportOpen && (
        <WatcherReportSheet
          pactId={pactId}
          watcherId={comment.user_id}
          watcherName={nameOf(comment)}
          isSecondReport={reportedAt > 0}
          onClose={() => setReportOpen(false)}
          onDone={onChanged}
        />
      )}
    </div>
  );
}

function Replies({
  pactId,
  weekly,
  parentId,
  me,
  highlightId,
  likeOverrides,
  onReply,
  onChanged,
  onDeleted,
  onLike,
}: {
  weekly: boolean;
  pactId: number;
  parentId: number;
  me?: number;
  highlightId: number | null;
  likeOverrides: Record<number, { liked: boolean; count: number }>;
  onReply: (comment: PactComment) => void;
  onChanged: () => void;
  onDeleted: (comment: PactComment) => void;
  onLike: (comment: PactComment, next: boolean) => void;
}) {
  const replies = useQuery({
    queryKey: [...queryKeys.pacts.comments(pactId), 'replies', parentId],
    queryFn: () => socialService.getReplies(pactId, parentId),
    staleTime: 1000 * 20,
  });
  if (replies.isLoading) return <p className="py-2 pl-[52px] text-[12.5px]" style={{ color: MUTED }}>Loading replies…</p>;
  if (replies.isError) {
    return (
      <button type="button" onClick={() => void replies.refetch()} className="py-2 pl-[52px] text-[12.5px] font-bold" style={{ color: NAVY }}>
        Couldn&apos;t load replies. Try again
      </button>
    );
  }
  return (
    <div className="ml-[42px]">
      {(replies.data?.rows ?? []).map((reply: PactComment) => (
        <CommentRow
          key={reply.id}
          comment={reply}
          weekly={weekly}
          pactId={pactId}
          me={me}
          small
          highlighted={highlightId === reply.id}
          onReply={onReply}
          onChanged={onChanged}
          onDeleted={onDeleted}
          likeOverride={likeOverrides[reply.id]}
          onLike={onLike}
        />
      ))}
    </div>
  );
}

interface CommentSectionProps {
  pactId: number;
  /** What the pact says it has now. The section reports the new total as people add and delete. */
  initialCount: number;
  onCountChange?: (count: number) => void;
  /** A comment (or reply) to scroll to and highlight, from a notification. */
  focusCommentId?: number | null;
  /** The latest moment's question, pinned above that day's comments. */
  question?: MomentQuestion | null;
  /** First name of whoever asked it ("Priya asks"). */
  askerName?: string;
  creatorId?: number | null;
  /** An "Every week" pact: Week 2, not Day 9. */
  weekly?: boolean;
  /** The day on screen on the pact page: new comments belong to it and its comments come first. */
  day?: number | null;
  photo?: CommentPhoto | null;
  /** The new count for what's open (the photo or the text post). */
  onPhotoCountChange?: (id: number, count: number) => void;
}

export default function CommentSection({
  pactId,
  initialCount,
  onCountChange,
  focusCommentId = null,
  question = null,
  askerName = 'They',
  creatorId = null,
  weekly = false,
  day = null,
  photo = null,
  onPhotoCountChange,
}: CommentSectionProps) {
  const { user } = useAuthStore();
  const me = typeof user?.id === 'number' ? user.id : user?.id != null ? Number(user.id) : undefined;
  const queryClient = useQueryClient();
  // One list, newest first, like Instagram: no Top/Newest switch and no day tabs (they hid most
  // comments behind the latest day). Each comment carries its day as a small label instead.
  const sort: Sort = 'newest';
  // The days are still read for the latest one: a new comment belongs to it, and the quick replies name it.
  const days = useQuery({
    queryKey: [...queryKeys.pacts.comments(pactId), 'days'],
    queryFn: () => socialService.getCommentDays(pactId),
    staleTime: 1000 * 30,
  });
  const dayList = days.data ?? [];
  // The day on screen wins; without one, the latest day with comments.
  const latestDay = day ?? dayList.find((d) => d.day_number)?.day_number ?? null;
  // The photo on screen, or everything said on the pact.
  const [onlyPhoto, setOnlyPhoto] = useState(photo != null && !photo.all && focusCommentId == null);
  const onText = photo?.kind === 'text';
  const query = usePactComments(pactId, sort, true, null, onlyPhoto && !onText ? photo?.id : null, onlyPhoto && onText ? photo?.id : null);
  const startCount = useRef(initialCount);
  const net = useRef(0);
  const photoStart = useRef(photo?.count ?? 0);
  const photoNet = useRef(0);
  const pactTotal = Math.max(0, startCount.current + net.current);
  const photoTotal = Math.max(0, photoStart.current + photoNet.current);
  const listed = onlyPhoto ? photoTotal : pactTotal;
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [likeOverrides, setLikeOverrides] = useState<Record<number, { liked: boolean; count: number }>>({});
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // That day's comments first (newest first), then everything else.
  const comments = useMemo(() => {
    const all = (query.data?.pages ?? []).flatMap((page: any) => page.data ?? []) as PactComment[];
    if (day == null || photo) return all;
    return [...all.filter((c) => c.day_number === day), ...all.filter((c) => c.day_number !== day)];
  }, [query.data, day, photo]);
  const dayCount = day == null ? 0 : comments.filter((c) => c.day_number === day).length;
  const total = query.data?.pages?.[0]?.pagination?.total ?? comments.length;

  const report = useCallback(
    (delta: number, comment: Pick<PactComment, 'moment_id' | 'text_id'>) => {
      net.current += delta;
      onCountChange?.(Math.max(0, startCount.current + net.current));
      if (photo && (photo.kind === 'text' ? comment.text_id : comment.moment_id) === photo.id) {
        photoNet.current += delta;
        onPhotoCountChange?.(photo.id, Math.max(0, photoStart.current + photoNet.current));
      }
    },
    [onCountChange, onPhotoCountChange, photo],
  );
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.pacts.comments(pactId) });
  }, [queryClient, pactId]);

  // Land on the exact comment a notification was about. Runs once per link, not again when the sort changes.
  const focusStarted = useRef<number | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!focusCommentId || !query.isSuccess || focusStarted.current === focusCommentId) return;
    focusStarted.current = focusCommentId;
    (async () => {
      try {
        const target = (await socialService.getComment(pactId, focusCommentId)) as PactComment;
        if (!alive.current) return;
        if (target.parent_id) setExpanded((prev) => ({ ...prev, [target.parent_id as number]: true }));
        // Make sure the top-level comment holding it is on the page.
        const topId = target.parent_id ?? target.id;
        let result: typeof query.data | undefined = query.data;
        let more = query.hasNextPage;
        let guard = 0;
        while (guard++ < 15 && more && !(result?.pages ?? []).some((page: any) => (page.data ?? []).some((c: PactComment) => c.id === topId))) {
          const next = await query.fetchNextPage();
          result = next.data;
          more = next.hasNextPage;
          if (!alive.current) return;
        }
        setHighlightId(target.id);
      } catch {
        // The comment is gone; the list still opens.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusCommentId, pactId, query.isSuccess]);

  // Scroll to the highlighted comment once it is on screen (a reply may still be loading), then fade the highlight.
  useEffect(() => {
    if (highlightId == null) return;
    let tries = 0;
    const poll = window.setInterval(() => {
      const el = document.getElementById(`comment-${highlightId}`);
      if (el || ++tries > 20) {
        window.clearInterval(poll);
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }, 150);
    const fade = window.setTimeout(() => setHighlightId(null), 3600);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(fade);
    };
  }, [highlightId]);

  const like = async (comment: PactComment, next: boolean) => {
    const previous = likeOverrides[comment.id] ?? { liked: Boolean(comment.liked_by_me), count: Number(comment.like_count ?? 0) };
    setLikeOverrides((prev) => ({ ...prev, [comment.id]: { liked: next, count: Math.max(0, previous.count + (next ? 1 : -1)) } }));
    try {
      const response = await (next ? socialService.likeComment(pactId, comment.id) : socialService.unlikeComment(pactId, comment.id));
      setLikeOverrides((prev) => ({ ...prev, [comment.id]: { liked: Boolean(response.data?.liked), count: Number(response.data?.like_count ?? 0) } }));
      await queryClient.invalidateQueries({ queryKey: queryKeys.pacts.comments(pactId) });
    } catch {
      setLikeOverrides((prev) => ({ ...prev, [comment.id]: previous }));
      toast.error("Couldn't save that like");
    } finally {
      setLikeOverrides((prev) => {
        const { [comment.id]: _gone, ...rest } = prev;
        return rest;
      });
    }
  };

  const startReply = (comment: PactComment) => {
    const name = comment.user_id === me ? 'You' : nameOf(comment);
    setReplyTo({ id: comment.id, name, text: comment.text || 'GIF' });
    // Answering someone starts the message with their name, like the other apps.
    const mention = comment.user_id === me ? '' : `@${firstName(nameOf(comment))} `;
    setText(mention);
    window.setTimeout(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(mention.length, mention.length);
    }, 50);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || posting) return;
    // A message that is only the @name is not a reply.
    if (replyTo && /^@\S+$/.test(body)) return;
    setPosting(true);
    try {
      const response = await socialService.addComment(pactId, body, replyTo?.id ?? null, latestDay, onText ? null : photo?.id, onText ? photo?.id : null);
      const created = response.data as PactComment;
      report(1, created);
      setText('');
      const parent = created.parent_id ?? null;
      setReplyTo(null);
      if (parent) {
        setExpanded((prev) => ({ ...prev, [parent]: true }));
      }
      // The photo's own count and preview sit under it on the pact page.
      await queryClient.invalidateQueries({ queryKey: created.moment_id || created.text_id ? queryKeys.pacts.detail(pactId) : queryKeys.pacts.comments(pactId) });
      setHighlightId(created.id);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Couldn't post that. Try again.");
    } finally {
      setPosting(false);
    }
  };

  // One tap starts a comment; people can add to it before posting.
  const chipDay = latestDay;
  const quickReplies =
    me != null && creatorId != null && me === Number(creatorId)
      ? ['Thank you all', weekly ? 'See you next week' : 'See you tomorrow', weekly ? 'Same time next week?' : 'Same time tomorrow?']
      : [chipDay ? (weekly ? `Strong ${slot(chipDay, true).toLowerCase()}` : `Strong Day ${chipDay}`) : 'Strong one', 'How did it feel?', weekly ? 'Same time next week?' : 'Same time tomorrow?'];

  const deleted = (comment: PactComment) => {
    // Taking a comment down takes its replies with it.
    report(-(1 + Number(comment.reply_count ?? 0)), comment);
    if (comment.moment_id != null || comment.text_id != null) void queryClient.invalidateQueries({ queryKey: queryKeys.pacts.detail(pactId) });
    // A note comes off its photo as well, so refresh wherever that photo shows.
    if (comment.proof_id != null) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pacts.detail(pactId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.feed.all });
      void queryClient.invalidateQueries({ queryKey: ['my-pacts'] });
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {photo && pactTotal > photoTotal && (
        <div className="flex shrink-0 gap-1.5 px-4 pt-2.5" role="group" aria-label="Which comments">
          {[
            { on: onlyPhoto, label: `${onText ? 'This post' : 'This photo'} · ${photoTotal}`, pick: true },
            { on: !onlyPhoto, label: `Whole pact · ${pactTotal}`, pick: false },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              aria-pressed={tab.on}
              onClick={() => setOnlyPhoto(tab.pick)}
              className="h-10 rounded-full px-4 text-[12.5px] font-bold transition active:scale-95"
              style={tab.on ? { background: NAVY, color: '#FFFFFF' } : { background: '#ECEEF2', color: INK }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex shrink-0 items-center px-5 pb-0.5 pt-2">
        <span className="text-[12px] font-semibold" style={{ color: MUTED }}>
          {listed} {listed === 1 ? 'comment' : 'comments'} · {!photo && day != null && dayCount > 0 ? `${slot(day, weekly)} first` : 'newest first'}
        </span>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-2">
        {question && (!photo || question.proof_id === photo.id) && (
          <div className="px-2 pb-1 pt-1.5">
            <MomentQuestionCard
              pactId={pactId}
              question={question}
              askerName={askerName}
              isAsker={askerName === 'You'}
              onAnswer={askerName === 'You' ? undefined : () => window.setTimeout(() => inputRef.current?.focus(), 30)}
            />
          </div>
        )}
        {query.isLoading ? (
          <p className="py-10 text-center text-[13px]" style={{ color: MUTED }}>Loading comments…</p>
        ) : query.isError ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <AlertCircle className="size-5" style={{ color: MUTED }} />
            <p className="text-[13px]" style={{ color: MUTED }}>Couldn&apos;t load the comments. Try again.</p>
            <button type="button" onClick={() => void query.refetch()} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-extrabold" style={{ border: `0.5px solid ${LINE}`, color: INK }}>
              <RotateCw className="size-3.5" /> Retry
            </button>
          </div>
        ) : comments.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-[15px] font-extrabold" style={{ color: INK }}>No comments yet</p>
            <p className="mt-1 text-[12.5px]" style={{ color: MUTED }}>Be the first to cheer them on!</p>
          </div>
        ) : (
          <>
            {comments.map((comment) => {
              const replies = Number(comment.reply_count ?? 0);
              const open = Boolean(expanded[comment.id]);
              return (
                <div key={comment.id}>
                  <CommentRow
                    comment={comment}
                    weekly={weekly}
                    pactId={pactId}
                    me={me}
                    highlighted={highlightId === comment.id}
                    onReply={startReply}
                    onChanged={refresh}
                    onDeleted={deleted}
                    likeOverride={likeOverrides[comment.id]}
                    onLike={like}
                  />
                  {replies > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => ({ ...prev, [comment.id]: !open }))}
                      className="-my-1 ml-[50px] flex min-h-10 items-center gap-2 text-[12.5px] font-bold"
                      style={{ color: MUTED }}
                    >
                      <span className="h-px w-6" style={{ background: LINE }} aria-hidden="true" />
                      {open ? 'Hide replies' : `View ${replies} ${replies === 1 ? 'reply' : 'replies'}`}
                    </button>
                  )}
                  {open && (
                    <Replies
                      pactId={pactId}
                      weekly={weekly}
                      parentId={comment.id}
                      me={me}
                      highlightId={highlightId}
                      likeOverrides={likeOverrides}
                      onReply={startReply}
                      onChanged={refresh}
                      onDeleted={deleted}
                      onLike={like}
                    />
                  )}
                </div>
              );
            })}
            {query.hasNextPage && (
              <button
                type="button"
                onClick={() => void query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="mx-auto mt-2 flex min-h-11 items-center rounded-full px-4 text-[12.5px] font-extrabold disabled:opacity-60"
                style={{ border: `0.5px solid ${LINE}`, color: INK }}
              >
                {query.isFetchingNextPage ? 'Loading…' : `Show more · ${Math.max(0, total - comments.length)} left`}
              </button>
            )}
          </>
        )}
      </div>

      <div className="shrink-0 border-t" style={{ borderColor: '#E3E6EB', background: '#FFFFFF' }}>
        {replyTo && (
          <div className="flex items-center gap-2 py-1 pl-4 pr-1" style={{ background: '#F1F3F6' }}>
            <div className="min-w-0 flex-1 truncate text-[12.5px]" style={{ color: MUTED }}>
              Replying to <b style={{ color: INK }}>{replyTo.name}</b>
              <span className="opacity-80"> · {replyTo.text}</span>
            </div>
            <button type="button" onClick={() => { setReplyTo(null); setText(''); }} aria-label="Cancel reply" className="flex size-9 shrink-0 items-center justify-center" style={{ color: MUTED }}>
              <X className="size-4" />
            </button>
          </div>
        )}
        {!replyTo && !text && (
          <div className="flex gap-1.5 overflow-x-auto px-3 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {quickReplies.map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => {
                  setText(`${line} `);
                  window.setTimeout(() => inputRef.current?.focus(), 30);
                }}
                className="h-8 shrink-0 rounded-full px-3 text-[12.5px] font-semibold transition active:scale-95"
                style={{ background: '#ECEEF2', color: INK }}
              >
                {line}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={submit} className="flex items-center gap-2.5 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2">
          <UserAvatarLink name={user?.full_name || user?.username} avatarUrl={user?.avatar_url} onFire={user?.on_fire} size={30} />
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={replyTo ? 'Add a reply' : onText ? 'Comment on this post' : photo ? 'Comment on this photo' : 'Add a comment'}
            aria-label={replyTo ? 'Add a reply' : 'Add a comment'}
            maxLength={1000}
            enterKeyHint="send"
            className="h-10 min-w-0 flex-1 rounded-full px-4 text-[16px] placeholder:text-[#8A8C93] focus:outline-none focus-visible:outline-none"
            style={{ background: '#FFFFFF', border: '0.5px solid #E3E6EB', color: INK }}
            disabled={posting}
          />
          <button
            type="submit"
            disabled={posting || !text.trim() || Boolean(replyTo && /^@\S+$/.test(text.trim()))}
            className="flex min-h-10 min-w-11 items-center justify-center text-[13.5px] font-extrabold disabled:opacity-35"
            style={{ color: NAVY }}
          >
            {posting ? <MarkTicker size={16} /> : 'Post'}
          </button>
        </form>
      </div>
    </div>
  );
}
