'use client';

import TipButton from '@/components/tips/TipButton';
import AutoPlayVideo from '@/components/media/AutoPlayVideo';
import { pactInviteMessage } from '@/lib/inviteMessages';
import { cleanTitle } from '@/lib/titleCase';
import { endedShort } from '@/lib/pactEnded';
import CircleWatch from '@/components/brand/CircleWatch';
import { useTodayStatus } from '@/hooks/useTodayStatus';
import LockedMedia from '@/components/private/LockedMedia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Flag, Trash2, MessageCircle, Check, Camera, Heart, MoreVertical, Lock, Share, Flame } from 'lucide-react';
import BodyPortal from './BodyPortal';
import StoryCaptureSheet from './stories/StoryCaptureSheet';
import CommentsBottomSheet from './CommentsBottomSheet';
import CardConversation from './CardConversation';
import Avatar from './Avatar';
import UserAvatarLink from './UserAvatarLink';
import GoalMatchStrip from './GoalMatchStrip';
import PactGallery, { buildGalleryTiles } from './PactGallery';
import { useReportPact } from '@/hooks/usePactActions';
import { useGoalMatches } from '@/hooks/usePactMatches';
import { useAuthStore } from '@/store/auth';
import { useDeleteMoment, usePactStoriesToday } from '@/hooks/useStories';
import DeleteMomentSheet from './stories/DeleteMomentSheet';
import { MarkProgress } from './brand/CircleMark';
import { isPhotoStory, postedAgo } from '@/lib/stories';
import { pactLocalToday } from '@/lib/pactCompletionState';
import { settlePendingMoments, usePendingMoments } from '@/lib/pendingMoments';
import { getDisplayName } from '@/lib/displayName';
import { hasPactMomentum } from '@/lib/pactMomentum';
import { pactService, socialService } from '@/services/api';
import { useQueryClient } from '@tanstack/react-query';
import { syncPactLike } from '@/lib/syncPactLike';
import toast from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory';
import { finishLine } from '@/lib/finishLine';
import { shareUrl } from '@/lib/siteUrl';

// Support (the old swipe-right vote-support action) has been removed —
// Cheer and Join now cover that ground, so "skip" is the only remaining
// vote direction. Swiping the hero ONLY pages through photos, and that
// paging is native CSS scroll-snap inside PactGallery — voting, cheering,
// and joining are button-only actions (see the action row below).
type VoteDirection = 'skip';

interface FeedPactCardProps {
  pact: any;
  userVote?: string | null;
  onVote?: (pactId: number, vote: VoteDirection) => Promise<void> | void;
  onDismiss?: (pactId: number) => void;
  /** Unused since moments post through the camera sheet; kept so existing callers still compile. */
  onProofUpload?: (pactId: number, proof?: any) => void;
  detailHref?: string;
  dismissOnVote?: boolean;
  showVoteActions?: boolean;
  canUploadProof?: boolean;
  onAddMoment?: () => void;
  /** Known from today's moments (e.g. the Pacts tab); otherwise guessed from the card's own moments. */
  postedToday?: boolean;
  onJoined?: () => void | Promise<void>;
  onStartOwnVersion?: () => void;
  canReport?: boolean;
  /** When nested in a detail-page shell, remove the card's outer chrome. */
  chromeless?: boolean;
  /**
   * The pact detail page renders its own dedicated hero (cover photo,
   * category/title overlay, progress ring) above this card, so showing the
   * carousel + category/title/caption/avatar-streak row here too would
   * duplicate that exact content a second time. When true, only the
   * creator row, action row (cheer/comment/share), and discover-match
   * strip render — the parts the detail page doesn't build itself.
   */
  hideHeroAndTitle?: boolean;
  /** Full proof list fetched separately by a detail page; the feed falls back to the proofs on the pact. */
  galleryProofs?: any[];
  /** The home feed: the card and its photo run edge to edge, like Instagram. */
  edgeToEdge?: boolean;
}

const REPORT_OPTIONS = [
  {
    value: 'fake_or_ai' as const,
    title: 'Fake or AI-generated',
    description: 'Looks synthetic, staged, or not genuinely created by the author.',
  },
  {
    value: 'spam' as const,
    title: 'Spam',
    description: 'Repeated, promotional, or irrelevant content that clutters the feed.',
  },
  {
    value: 'offensive' as const,
    title: 'Offensive',
    description: 'Contains harassment, hate, or other harmful content.',
  },
];

function formatEndsIn(endDateRaw?: string) {
  if (!endDateRaw) return 'Ends soon';

  const endDate = new Date(endDateRaw);
  if (Number.isNaN(endDate.getTime())) return 'Ends soon';

  const diffMs = endDate.getTime() - Date.now();
  if (diffMs <= 0) return 'Ended';

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (days < 1) return 'Ends today';
  if (days <= 6) return `${days} day${days === 1 ? '' : 's'} left`;
  if (days < 30) return `${Math.round(days / 7)} week${Math.round(days / 7) === 1 ? '' : 's'} left`;
  return `${Math.round(days / 30)} month${Math.round(days / 30) === 1 ? '' : 's'} left`;
}

function formatCompactCount(count: number) {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return `${count}`;
}

function getProofs(pact: any) {
  // Feed list responses only ever embedded a single latest proof
  // (`proof_url`), so the feed hero never had more than one photo to
  // swipe/page through — not a gesture bug, a data gap. `recent_proofs` is a
  // capped array the list endpoint can add (see
  // BACKEND_SPEC_FEED_GALLERY_PROOFS.md) with the same per-proof shape as
  // the detail page's `/pacts/{id}/proofs`; prefer it the moment it's
  // present, and fall back to the single-photo behavior below until then.
  const recentProofs = Array.isArray(pact.recent_proofs) ? pact.recent_proofs : [];
  if (recentProofs.length > 0) {
    const normalized = recentProofs
      .map((proof: any, index: number) => {
        const url = proof?.proof_url || proof?.url || proof?.file_url || '';
        if (!url) return null;
        const type = (proof?.proof_type || proof?.type || 'image').toString().toLowerCase();
        return {
          id: proof?.id ?? `${pact.id ?? 'proof'}-${index}`,
          url,
          type: type === 'video' ? 'video' : 'image',
          description: proof?.caption || proof?.description || '',
          uploadedAt: proof?.uploaded_at || proof?.created_at || null,
          uploader: proof?.uploader || proof?.username || null,
          uploaderName: proof?.full_name || proof?.uploader_full_name || proof?.name || null,
          // Was `?? index + 1`: recent_proofs is newest-first, so any proof
          // missing a real day_number (the upload flow didn't send one
          // until this was fixed — see ProofUploadModal) silently got
          // labeled "Day 1" regardless of which day it actually landed on.
          // Leaving it undefined instead falls through to PactGallery's
          // generic "Proof" tag — an honest unknown beats a fabricated,
          // often-wrong one.
          day: proof?.day_number ?? proof?.day ?? undefined,
        };
      })
      .filter(Boolean);
    if (normalized.length > 0) return normalized;
  }

  const clips = Array.isArray(pact.proofClips) ? pact.proofClips : [];
  const normalizedProofs = clips
    .map((clip: any, index: number) => {
      const url = clip?.url || clip?.file_url || clip?.fileUrl || '';
      if (!url) return null;
      const type = (clip?.proof_type || clip?.type || 'image').toString().toLowerCase();
      return {
        id: clip?.id ?? `${pact.id ?? 'proof'}-${index}`,
        url,
        type: type === 'video' ? 'video' : 'image',
        description: clip?.caption || clip?.text || clip?.description || '',
        uploadedAt: clip?.uploaded_at || clip?.created_at || null,
        uploader: clip?.uploader || clip?.username || null,
        day: clip?.day ?? undefined,
      };
    })
    .filter(Boolean);

  if (normalizedProofs.length > 0) {
    return normalizedProofs;
  }

  const fallbackUrl = typeof pact.proof_url === 'string' && pact.proof_url.trim().length > 0 ? pact.proof_url : '';
  if (!fallbackUrl) return [];

  return [{
    id: pact.id ?? 'single-proof',
    url: fallbackUrl,
    type: (pact.proof_type || 'image').toString().toLowerCase() === 'video' ? 'video' : 'image',
    description: pact.latest_proof_caption || '',
    uploadedAt: pact.latest_proof_upload_date || null,
    uploader: pact.creator || pact.creator_username || null,
    day: undefined,
  }];
}

function getMedia(pact: any) {
  const proofs = getProofs(pact);
  const firstProof = proofs[0];
  const proofUrl = firstProof?.url || '';
  const proofType = firstProof?.type || 'image';
  const caption = firstProof?.description || '';

  return {
    proofUrl,
    proofType,
    caption,
    hasMedia: typeof proofUrl === 'string' && proofUrl.trim().length > 0,
  };
}

/**
 * Days-elapsed-vs-pact-duration progress, used as the hero visual whenever
 * a pact has no proof photo yet. Falls back to null (rendering the older
 * avatar/camera placeholder instead) when the pact is missing the dates
 * needed to compute a meaningful percentage.
 */
function getDurationProgress(pact: any) {
  const startRaw = pact.start_date || pact.created_at;
  const endRaw = pact.end_date || pact.deadline;
  if (!startRaw || !endRaw) return null;

  const startMs = new Date(startRaw).getTime();
  const endMs = new Date(endRaw).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return null;

  const totalDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
  const elapsedDays = Math.max(0, Math.min(totalDays, Math.round((Date.now() - startMs) / (1000 * 60 * 60 * 24))));
  const percent = Math.max(0, Math.min(100, Math.round((elapsedDays / totalDays) * 100)));

  return { percent, elapsedDays, totalDays };
}

/** "6:12 am" today, "Yesterday", otherwise "17 Oct". */
function formatPostedAt(raw?: string | null) {
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (dayDiff === 0) return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  if (dayDiff === 1) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** One segment per day for short pacts (10 days or fewer), a plain bar for longer ones. */
function DayBar({ day, total }: { day: number; total: number }) {
  const filled = Math.max(0, Math.min(total, day));
  if (total <= 10) {
    return (
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="h-1.5 flex-1 rounded-[3px]" style={{ background: i < filled ? 'var(--navy)' : 'var(--hairline)' }} />
        ))}
      </div>
    );
  }
  return (
    <div className="mt-2 h-1.5 overflow-hidden rounded-[3px]" style={{ background: 'var(--hairline)' }} aria-hidden="true">
      <div className="h-full rounded-[3px]" style={{ width: `${Math.round((filled / total) * 100)}%`, background: 'var(--navy)' }} />
    </div>
  );
}

/** Small progress ring for the no-proof-yet strip. */

export default function FeedPactCard({
  pact,
  userVote,
  onVote,
  onDismiss,
  onProofUpload,
  detailHref,
  dismissOnVote = true,
  showVoteActions,
  canUploadProof,
  onAddMoment,
  postedToday: postedTodayProp,
  onJoined,
  onStartOwnVersion,
  canReport = true,
  chromeless = false,
  hideHeroAndTitle = false,
  galleryProofs,
  edgeToEdge = false,
  }: FeedPactCardProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { pacts: todayPacts } = useTodayStatus();
  const reportMutation = useReportPact(pact.id);
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmDeleteMoment, setConfirmDeleteMoment] = useState(false);
  const { remove: removeMoment, deleting: deletingMoment } = useDeleteMoment();
  const [commentSheetOpen, setCommentSheetOpen] = useState(false);
  // Double-tap the photo: a big heart pops (and the pact is liked).
  const [heartBurst, setHeartBurst] = useState(0);
  const tapTimerRef = useRef<number | null>(null);
  // The feed/detail list responses don't serialize a live comment count yet
  // (see BACKEND_SPEC_COMMENT_COUNT.md — the `Pact.comment_count` column
  // exists and is kept up to date server-side, it's just never included in
  // the response payload), so `commentCount` below is always 0 from list
  // data. Once the chat sheet has been opened at least once, CommentSection
  // reports back the real total from its own paginated query via this
  // callback, so the badge/label self-correct without a page reload.
  const [liveCommentCount, setLiveCommentCount] = useState<number | null>(null);
  const [exitDirection, setExitDirection] = useState<VoteDirection | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  // Tracks whether this specific card fired the join confetti, so the
  // unmount cleanup below only resets the (shared, global) confetti canvas
  // when it's actually this card's own celebration still in flight.
  const didCelebrateRef = useRef(false);
  const [displayVote, setDisplayVote] = useState<string | null>(null);
  const [likeCount, setLikeCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [isLikeBouncing, setIsLikeBouncing] = useState(false);
  const likeInFlightRef = useRef(false);
  const queryClient = useQueryClient();
  const [isJoining, setIsJoining] = useState(false);
  const [activeProofIndex, setActiveProofIndex] = useState(0);
  // Local "have I joined" state, synced from the server flags below but also
  // flipped optimistically the moment a join succeeds — without this, the
  // Join button stayed rendered as "Join" after a successful join (nothing
  // ever re-derived joinAllowed/isParticipant, since both were computed
  // straight from the now-stale pact.can_join / pact.is_joined_by_me props,
  // and no refetch happens on this card), so a second tap hit the backend's
  // "already joined" rejection instead of being a no-op.
  const [displayJoined, setDisplayJoined] = useState(false);

  useEffect(() => {
    setExitDirection(null);
    setIsVoting(false);
    setActiveProofIndex(0);
    setMoreMenuOpen(false);
  }, [pact.id]);

  // canvas-confetti cleanup on unmount.
  useEffect(() => {
    return () => {
      // canvas-confetti's default confetti() call attaches one shared,
      // full-viewport canvas straight to document.body with its own
      // requestAnimationFrame loop — independent of this component's
      // lifecycle. If the user navigates away while the join celebration is
      // still animating (particles take a couple seconds to fully settle),
      // that canvas keeps rendering right on top of whatever screen they
      // land on next. reset() immediately halts the loop and removes the
      // canvas. Only calling it when THIS card actually fired the
      // celebration avoids one feed card's unmount (e.g. a virtualized list
      // recycling an off-screen card) from cutting off a different card's
      // still-playing celebration, since the canvas is shared globally.
      if (didCelebrateRef.current) {
        confetti.reset();
      }
    };
  }, []);

  useEffect(() => {
    setDisplayVote(userVote === 'doubt' ? 'skip' : userVote ?? null);
  }, [userVote]);

  useEffect(() => {
    setLikeCount(Number(pact.like_count ?? 0));
    setLiked(Boolean(pact.is_liked_by_me));
  }, [pact.like_count, pact.is_liked_by_me, pact.id]);

  // Re-sync from the server whenever fresh pact data actually arrives (e.g.
  // this card gets recycled to a different pact, or a parent list refetches
  // after this one's own optimistic update settles) — join_block_reason is
  // included as a second signal alongside is_joined_by_me since both
  // endpoints set it to 'already_joined' precisely when the viewer has
  // already joined, giving the same answer through an independent field.
  useEffect(() => {
    setDisplayJoined(Boolean(pact.is_joined_by_me) || pact.join_block_reason === 'already_joined');
  }, [pact.id, pact.is_joined_by_me, pact.join_block_reason]);

  const creatorLabel = getDisplayName(
    pact.creator_id ?? pact.user_id ?? pact.creator?.id,
    pact.creator || pact.creator_username || 'creator',
  );
  const creatorUsername = pact.creator_username || null;
  const creatorProfileHref = creatorUsername ? `/profile/${encodeURIComponent(creatorUsername)}` : null;
  const isOwnPact = creatorLabel === 'You';
  const creatorAvatarUrl = pact.creatorAvatarUrl || pact.creator_avatar_url || (isOwnPact ? user?.avatar_url : null) || null;
  // Initials come from the real name, never from "You".
  const creatorAvatarName = pact.creator_full_name || (isOwnPact ? user?.full_name || user?.username : null) || pact.creator_username || creatorLabel;
  // Circle name only — NOT category. category is already shown as its own
  // label directly above the title; falling back to it here duplicated the
  // same text as a second line (e.g. "Startup" under "Startup · Save
  // ₹50,000 in 30 Days") for any pact that isn't scoped to a circle.
  const circleLabel = pact.circle || pact.circle_name || null;
  // Where the pact lives, always: the circle's name, Followers or Public.
  const audienceLabel = circleLabel || (pact.visibility === 'private' ? 'Followers' : pact.visibility === 'public' || pact.is_public ? 'Public' : null);
  const proofCount = Number(pact.proof_count ?? pact.proofClips?.length ?? 0);
  const commentCount = liveCommentCount ?? Number(pact.comment_count ?? pact.comments?.length ?? 0);
  const timeRemaining = pact.timeRemaining || formatEndsIn(pact.end_date || pact.deadline);
  const proofs = useMemo(() => getProofs(pact), [pact]);
  const media = useMemo(() => getMedia(pact), [pact]);
  const progressInfo = useMemo(() => getDurationProgress(pact), [pact]);
  // Your own just-posted moments go in front until the server's list has them (see pendingMoments).
  const pendingMoments = usePendingMoments(Number(pact.id));
  const serverProofs = galleryProofs ?? proofs;
  const shownProofs = useMemo(() => {
    if (pendingMoments.length === 0) return serverProofs;
    const serverIds = new Set(serverProofs.map((proof: any) => proof?.id));
    const local = pendingMoments
      .filter((moment) => !serverIds.has(moment.id))
      .map((moment) => ({ id: moment.id, url: moment.url, type: moment.type, description: '', uploadedAt: moment.uploadedAt, uploader: moment.uploader, uploaderName: moment.uploaderName, day: undefined }));
    return local.length ? [...local, ...serverProofs] : serverProofs;
  }, [pendingMoments, serverProofs]);
  useEffect(() => {
    if (pendingMoments.length === 0) return;
    settlePendingMoments(Number(pact.id), serverProofs.map((proof: any) => Number(proof?.id)).filter((id: number) => id > 0));
  }, [pendingMoments, serverProofs, pact.id]);
  // One tile list for the hero and the carousel.
  const tiles = useMemo(() => buildGalleryTiles(shownProofs), [shownProofs]);
  const activeProof = tiles[activeProofIndex] ?? tiles[0] ?? null;
  const isExiting = exitDirection !== null;
  const resolvedDetailHref = detailHref || `/pacts/${pact.id}`;
  // The feed-list endpoint (/api/pacts) never returns a participants array,
  // only an is_joined_by_me flag, unlike the pact detail endpoint. Fall back
  // to that flag here so membership-gated actions (e.g. proof upload) work
  // correctly on feed cards. displayJoined is OR'd in on top so a join that
  // just succeeded this render is reflected immediately, not just once the
  // participants array/is_joined_by_me flag catches up on a future refetch.
  const isParticipant = displayJoined || (Array.isArray(pact.participants)
    ? pact.participants.some((participant: any) => participant.id === user?.id || participant.user_id === user?.id)
    : Boolean(pact.is_joined_by_me));
  const isCreator = Boolean(
    user && (
      pact.creator_id === user.id ||
      pact.user_id === user.id ||
      (pact.creator_username && pact.creator_username === user.username)
    )
  );
  // Use the fuller isCreator check (also covers pact.user_id and
  // creator_username) rather than a bare pact.creator_id comparison —
  // otherwise a creator whose identity on this payload only resolves via
  // one of those other fields saw the passive "Proof photo" viewer empty
  // state instead of their own "Add today's proof photo" upload CTA.
  // Over when it's closed, or when its last day has passed even if nobody closed it.
  const pastEnd = Boolean(pact.end_date) && String(pact.end_date).slice(0, 10) <= new Date().toLocaleDateString('en-CA');
  const pactEnded = (Boolean(pact.status) && pact.status !== 'active') || pastEnd;
  const uploadAllowed = !pactEnded && (canUploadProof ?? Boolean(isCreator || isParticipant));
  const [captureOpen, setCaptureOpen] = useState(false);
  const joinAllowed = Boolean(pact.can_join) && !displayJoined;
  // Whether to render the button in its disabled "Joined" state instead of
  // hiding it — covers both "just joined this render" (displayJoined) and
  // "server already reported this pact as joined" (join_block_reason),
  // vs. every other block reason (creator, unauthenticated, pact not
  // active, etc.) where no button should render at all, same as before.
  const showJoinedState = displayJoined && (Boolean(pact.can_join) || pact.join_block_reason === 'already_joined');
  // Mutual-goal matching: same query for both placements below, just gated
  // on the pact actually having a category to match against. See
  // GoalMatchStrip / useGoalMatches / BACKEND_SPEC_MUTUAL_GOAL_MATCHING.md.
  const isPublicPact = Boolean(pact.is_public || pact.visibility === 'public');
  // Only cards that can show the strip ask for matches; every card used to ask.
  const goalMatchesQuery = useGoalMatches(pact.id, { enabled: Boolean(pact.category) && !isCreator && isPublicPact });
  const goalMatches = goalMatchesQuery.data?.matches ?? [];
  const goalMatchesTotal = goalMatchesQuery.data?.total_count ?? 0;
  const handleStartCircleWithMatches = () => {
    const ids = goalMatches.map((match) => match.user_id).join(',');
    if (!ids) return;
    // Carry the shared goal context along too — without this, the circle
    // wizard has no idea why these people were grouped together and starts
    // from a blank slate. category seeds the vibe step (skipped entirely);
    // pactId lets the eventual "create a matching pact" prompt look up the
    // originating pact's duration as a bonus prefill.
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('circle-match-invitees', JSON.stringify(goalMatches));
    }
    const params = new URLSearchParams({ inviteUserId: ids, confirmInvites: '1' });
    if (pact.category) params.set('category', pact.category);
    params.set('pactId', String(pact.id));
    router.push(`/circles/create?${params.toString()}`);
  };
  // Skip is a "should I join this?" decision for non-members only — once a
  // user has joined, there's nothing left to skip. Without the `!isParticipant`
  // guard here, a joined pact still showed a "Skip" button next to the
  // "Joined" badge (including on ended pacts, since join state and end state
  // are independent). The Joined badge alone is the source of truth for
  // status once a member; cheering remains available via the persistent
  // action-row cheer button below, so nothing is lost by hiding this row.
  const canSkip = Boolean(onVote) && !isCreator && !isParticipant && displayVote !== 'skip';
  const voteActionsVisible = (showVoteActions ?? Boolean(onVote)) && !isCreator && !isParticipant;

  // Single top-right slot in the title row: personal progress ring for
  // members with valid duration dates, a plain status badge for members
  // without them (pact missing start/end dates), or a Join CTA for everyone
  // else who's allowed to join. Consolidates what used to be a corner-badge
  // ring on the photo PLUS a separate "Joined"/"Creator" badge down in the
  // action row into one place.
  const showRing = (isParticipant || isCreator) && Boolean(progressInfo);
  const showStatusBadgeOnly = (isParticipant || isCreator) && !progressInfo;
  const showJoinCta = !isParticipant && !isCreator && (joinAllowed || showJoinedState);
  const joinBlockMessage: Record<string, string> = {
    unauthenticated: 'Sign in to join this pact',
    not_active: 'Joining is closed',
    full: 'This pact is full',
  };
  // Pact category is a plain lowercase enum value ("fitness", "coding",
  // etc.) with no emoji/label mapping anywhere in the frontend today — just
  // capitalize it for display rather than inventing icons that don't exist
  // elsewhere in the app.
  const pactCategoryLabel = pact.category
    ? String(pact.category).replace(/_/g, ' ').replace(/^./, (char: string) => char.toUpperCase())
    : null;
  // Real avatars of people who've engaged with this pact (recent_supporters,
  // mapped from the backend's RecentSupporterResponse list on every pact
  // payload). Deliberately NOT presented as "who's in this pact" — no
  // caller of this card actually passes a real participants array (the pact
  // detail page fetches and renders its own separate Participants section
  // outside this component), so claiming membership here would be
  // fabricating data. See GoalMatchStrip's own comment for the same
  // "don't let these avatars get mistaken for participants" principle.
  const supporterAvatars = Array.isArray(pact.recent_supporters) ? pact.recent_supporters : [];
  // Header subline: circle and when the latest photo went up. Category is the
  // fallback for pacts that aren't scoped to a circle.
  const postedAt = formatPostedAt(activeProof?.uploadedAt);
  // No photo on the pact, but someone may have posted a video moment today.
  // Show the newest one as the card's media instead of an empty strip.
  const todayStories = usePactStoriesToday(
    Number(pact.id),
    // The server answers 403 for people outside the pact and its circle, so
    // don't ask. A missing flag (older server) keeps the old behaviour.
    tiles.length === 0 && !hideHeroAndTitle && pact.can_view_moments !== false,
  );
  const momentStory =
    tiles.length === 0 && Array.isArray(todayStories.data) && todayStories.data.length > 0
      ? todayStories.data[todayStories.data.length - 1]
      : null;
  // Set on pacts the viewer paid to watch (from /api/my-watching).
  const watch: { new_moments?: number; latest_moment_at?: string | null } | null =
    pact.watch && typeof pact.watch === 'object' ? pact.watch : pact.paid_watching ? {} : null;
  const watchNew = Number(watch?.new_moments ?? 0);
  const headerSub = watch && watchNew > 0 && watch.latest_moment_at
    ? `New moment · ${postedAgo(watch.latest_moment_at) ?? 'just now'}`
    : momentStory
      ? [audienceLabel, postedAgo(momentStory.created_at)].filter(Boolean).join(' · ')
      : [audienceLabel, postedAt].filter(Boolean).join(' · ') || pactCategoryLabel;
  // Today's day comes from the server (the pact's own calendar day, the same number Home shows). The old
  // phone-side guess, rounding elapsed time, is only for payloads that don't carry it yet.
  const serverDay = pact.current_day != null ? Number(pact.current_day) : null;
  const dayNo = serverDay != null
    ? serverDay
    : 'current_day' in pact
      ? 0
      : progressInfo ? Math.min(progressInfo.totalDays, Math.max(1, progressInfo.elapsedDays)) : 0;
  // The pill on the photo follows the moment on screen: swipe to a Day 22 photo and it says Day 22.
  // Older photos were saved without a day, so work it out from when they went up (pact's own calendar).
  const slideDay = (() => {
    if (tiles.length === 0 || !activeProof) return null;
    if (activeProof.day) return Number(activeProof.day);
    if (!activeProof.uploadedAt || !pact.start_date) return null;
    try {
      const posted = pactLocalToday(pact, new Date(activeProof.uploadedAt));
      const diff = Math.round((Date.parse(`${posted}T00:00:00Z`) - Date.parse(`${String(pact.start_date).slice(0, 10)}T00:00:00Z`)) / 86_400_000);
      return Number.isFinite(diff) && diff >= 0 ? diff + 1 : null;
    } catch {
      return null;
    }
  })();
  const slideWho = activeProof
    ? activeProof.uploader && activeProof.uploader === user?.username
      ? 'You'
      : String(activeProof.uploaderName || activeProof.uploader || pact.creator_full_name || creatorLabel || '').trim().split(/\s+/)[0] || null
    : null;
  const slideWhen = formatPostedAt(activeProof?.uploadedAt);
  // "Day 1 · 2 of 3" when a day has several moments, counted in the order you swipe them.
  const sameDayTiles = slideDay ? tiles.filter((tile) => Number(tile.day) === slideDay) : [];
  const positionInDay = activeProof ? sameDayTiles.findIndex((tile) => tile.id === activeProof.id) + 1 : 0;
  const totalDays = Number(pact.total_days ?? pact.duration_days ?? progressInfo?.totalDays ?? 0);
  const restDays = Array.isArray(pact.rest_days) ? pact.rest_days.length : 0;
  const finishedPact = pactEnded && (pact.status === 'completed' || Number(pact.days_completed ?? 0) + restDays >= Math.ceil(0.75 * Math.max(1, totalDays)));
  // The chip is always TODAY's progress, matching Home and the "Post Day N" button. The day of the
  // clip on screen is a separate, smaller "Posted Day N" chip, only when it adds something.
  const badgeText = pactEnded
    ? `${finishedPact ? 'Finished' : endedShort(pact.end_date)}${totalDays ? ` · ${Math.min(totalDays, Number(pact.days_completed ?? 0) + restDays)} of ${totalDays} days` : ''}`
    : dayNo
      ? `Day ${dayNo}${totalDays ? ` of ${totalDays}` : ''}`
      : null;
  const postedText =
    slideDay && (pactEnded || slideDay !== dayNo)
      ? `Posted Day ${slideDay}`
      : null;
  const privateTag = pact.media_locked ? (pact.watch_price ? `Private · ₹${pact.watch_price}` : 'Private') : null;
  const todayKey = new Date().toDateString();
  // The page may know about today's videos (stories); the card's own moments
  // also catch photos. Either one means you've posted today.
  const postedToday =
    Boolean(postedTodayProp) ||
    tiles.some((tile) => tile.uploadedAt && new Date(tile.uploadedAt).toDateString() === todayKey && (!tile.uploader || tile.uploader === user?.username));
  // Your own live pact: your face sits in the CirclePact watch, filling with red as
  // today runs out (midnight in the pact's time zone), and turning to a check once you've posted.
  const todayRow = todayPacts.find((row) => row.id === pact.id);
  const todayEndsAt = todayRow?.day_ends_at ? Date.parse(todayRow.day_ends_at) : NaN;
  const todayWatch =
    todayRow && !pactEnded && creatorLabel === 'You' && (!momentStory || (user?.id != null && momentStory.user_id === user.id)) && Number.isFinite(todayEndsAt)
      ? (() => {
          const leftMs = Math.max(0, todayEndsAt - Date.now());
          const hours = Math.floor(leftMs / 3_600_000);
          const minutes = Math.floor((leftMs % 3_600_000) / 60_000);
          return {
            endsAt: todayEndsAt,
            elapsed: 1 - Math.min(1, leftMs / 86_400_000),
            done: Boolean(todayRow.posted_today || postedToday),
            leftLabel: hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`,
          };
        })()
      : null;
  const openCamera = () => {
    if (!uploadAllowed) return;
    if (onAddMoment) onAddMoment();
    else setCaptureOpen(true);
  };
  const showMomentum = showRing && hasPactMomentum(pact);
  // The Add moment pill replaces the old in-carousel "+ Add today" tile. With no
  // photo yet the dashed strip is the prompt, so the pill stays out of the way.
  const showAddPill = uploadAllowed && !hideHeroAndTitle;

  // Voting/cheering/joining are button-only actions (see the action row
  // below) — photo paging is native scroll inside PactGallery, so the card
  // itself never tilts or shifts as the user swipes through photos. The
  // only transform the wrapper ever needs is the skip-vote dismiss
  // animation.
  const transformStyle = useMemo(() => {
    if (isExiting) {
      return { transform: 'translateX(-115%) rotate(-12deg)', opacity: 0, transition: 'transform 260ms ease, opacity 260ms ease' };
    }
    return { transform: 'translate3d(0, 0, 0)', transition: 'transform 240ms ease, opacity 240ms ease' };
  }, [isExiting]);

  const completeVote = async (direction: VoteDirection) => {
    if (!canSkip || !onVote || isVoting) return;
    setIsVoting(true);

    const previousVote = displayVote;
    setDisplayVote(direction);

    try {
      await onVote(pact.id, direction);
      if (dismissOnVote && onDismiss) {
        setExitDirection(direction);
        window.setTimeout(() => onDismiss(pact.id), 250);
        return;
      }

      setIsVoting(false);
    } catch {
      setDisplayVote(previousVote);
      setIsVoting(false);
    }
  };

  // Like toggles instantly and reverts if the server rejects it. The ref
  // stops rapid double-taps from racing two requests for the same pact.
  const handleLikeTap = async () => {
    if (likeInFlightRef.current) return;
    likeInFlightRef.current = true;
    const wasLiked = liked;
    setLikeError(null);
    const optimisticCount = Math.max(0, likeCount + (wasLiked ? -1 : 1));
    setLiked(!wasLiked);
    setLikeCount(optimisticCount);
    syncPactLike(queryClient, Number(pact.id), { liked: !wasLiked, likeCount: optimisticCount });
    if (!wasLiked) {
      setIsLikeBouncing(true);
      window.setTimeout(() => setIsLikeBouncing(false), 150);
    }
    try {
      const response: any = wasLiked ? await socialService.unlikePact(pact.id) : await socialService.likePact(pact.id);
      const server = response?.data;
      if (server && typeof server.like_count === 'number') {
        setLikeCount(server.like_count);
        setLiked(Boolean(server.liked));
        syncPactLike(queryClient, Number(pact.id), { liked: Boolean(server.liked), likeCount: server.like_count });
      }
    } catch {
      setLiked(wasLiked);
      setLikeCount(likeCount);
      syncPactLike(queryClient, Number(pact.id), { liked: wasLiked, likeCount });
      setLikeError('Could not update your like. Try again.');
    } finally {
      likeInFlightRef.current = false;
    }
  };

  // Single tap anywhere on the hero (image / progress ring / placeholder)
  // opens the pact detail, same as tapping the rest of the card. Photo
  // paging happens via native scroll-snap inside PactGallery, and browsers
  // already distinguish a scroll gesture from a tap before firing (or
  // suppressing) `click` — no manual drag-vs-tap bookkeeping needed here.
  const handleMediaTap = (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement | null)?.closest('button,a')) return;

    if (isVoting || isExiting) {
      event.stopPropagation();
      return;
    }

    event.stopPropagation();
    // One tap opens the pact; a second tap within 260ms is a double-tap: like it, with a big heart.
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      setHeartBurst((n) => n + 1);
      if (!liked) void handleLikeTap();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      openOnActivePhoto();
    }, 240);
  };

  const handleReport = async (reason: 'fake_or_ai' | 'spam' | 'offensive') => {
    try {
      await reportMutation.mutateAsync(reason);
      setReportSheetOpen(false);
    } catch {
      setReportSheetOpen(false);
    }
  };

  const handleCopyShareLink = async () => {
    const url = shareUrl(resolvedDetailHref);
    // The goal and the ask go with the link, so the person opening it knows why they got it.
    const text = `${pactInviteMessage({ title: pact.title, mine: isOwnPact, day: dayNo || null, totalDays: totalDays || null, creatorName: pact.creator_full_name || pact.creator_username })} ${url}`;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for browsers/contexts without the Clipboard API.
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      // Pact visibility is enforced (or not) entirely by the backend when the
      // link is opened, not by anything on this button — warn the creator so
      // a "Just me"/private pact link isn't shared assuming it's locked down.
      if (pact.visibility === 'private') {
        toast('Invite copied. Heads up: this pact is private, so only people with access can open it', { icon: '🔒' });
      } else {
        toast.success('Invite copied. Paste it anywhere.');
      }
    } catch {
      toast.error('Could not copy link');
    }
  };


  const handleJoinPact = async () => {
    // showJoinedState (not just joinAllowed) also guards this — joinAllowed
    // alone flips false the instant displayJoined is set below, but that
    // update and the button re-render aren't perfectly synchronous, so this
    // is the actual belt-and-suspenders guard against a double-tap firing
    // the request twice.
    if (isJoining || !joinAllowed || showJoinedState) return;
    setIsJoining(true);
    try {
      await pactService.join(pact.id);
      // Flip local state immediately so the button reflects "Joined" (and
      // proof upload unlocks) right away — nothing here re-invalidates the
      // various list queries (feed/my-pacts/etc.) this card might be
      // rendered from, so without this the button silently reverted to
      // "Join" until a manual refresh, and a second tap then hit the
      // backend's "already joined" rejection instead of being a no-op.
      setDisplayJoined(true);
      await onJoined?.();
      const creatorName = creatorLabel || 'this creator';
      toast.success(`You joined ${creatorName}'s pact`);
      didCelebrateRef.current = true;
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.68 },
        colors: ['#1F3A93', '#17181D', '#A29C8D', '#D9CFBA'],
      });
    } catch (error: any) {
      // The join endpoint's rejection ("You cannot join this pact", 403) is
      // shared across every block reason — already joined, pact full,
      // creator, not active — so it can't be used to infer success here.
      // Genuinely-stale props (this card's pact.can_join was true, but the
      // server independently already has the viewer joined, e.g. a race
      // with another tab/device) are rare now that the button disables
      // itself the instant a join actually succeeds; when it does happen,
      // surface the real rejection rather than guessing at "already joined"
      // from an ambiguous message and risking masking a genuine failure
      // (e.g. the pact just filled up) as a false "Joined".
      toast.error(error?.response?.data?.detail || 'Failed to join pact');
    } finally {
      setIsJoining(false);
    }
  };

  // Card-wide navigation: everything outside the hero (header text, title,
  // description, and blank space) bubbles up to this. Avatar, overflow menu,
  // the hero itself, the action row, and "view all comments" each stop
  // propagation and handle their own tap instead — same pattern already used
  // for avatar links elsewhere in the app.
  const handleCardNavigate = () => {
    router.push(resolvedDetailHref);
  };
  // A tap on the photo opens the pact on that same photo, not on whichever one the page picks.
  const openOnActivePhoto = () => {
    const momentId = activeProof && typeof activeProof.id === 'number' && activeProof.id > 0 ? activeProof.id : null;
    if (momentId == null) {
      handleCardNavigate();
      return;
    }
    const joiner = resolvedDetailHref.includes('?') ? '&' : '?';
    router.push(`${resolvedDetailHref}${joiner}moment=${momentId}`);
  };

  // Immersive layout: the photo IS the card. Header, title and actions float
  // on it. Cards without a photo (or the detail page, which renders its own
  // hero) fall back to a compact plain layout.
  // Private pact the viewer hasn't been let into: the server sent no media.
  const lockedForMe = !hideHeroAndTitle && Boolean(pact.media_locked) && pact.can_view_media === false;
  // The moment on screen, if it's the viewer's own and a real stored moment
  // (not a cheer photo, and not the single-photo fallback built from the pact).
  const realProofIds = useMemo(() => {
    const source: any[] = galleryProofs ?? (Array.isArray(pact.recent_proofs) ? pact.recent_proofs : []);
    const ids = new Set(source.map((p: any) => p?.id).filter((id: any) => typeof id === 'number' && id > 0));
    pendingMoments.forEach((moment) => ids.add(moment.id));
    return ids;
  }, [galleryProofs, pact.recent_proofs, pendingMoments]);
  const myUsername = user?.username || null;
  const deletableMoment: { proofId?: number; storyId?: number; day?: number | null } | null =
    momentStory && user?.id != null && momentStory.user_id === user.id
      ? { storyId: momentStory.id }
      : activeProof &&
          activeProof.kind === 'proof' &&
          typeof activeProof.id === 'number' &&
          realProofIds.has(activeProof.id) &&
          myUsername != null &&
          (activeProof.uploader === myUsername || (isOwnPact && !activeProof.uploader))
        ? { proofId: activeProof.id, day: activeProof.day != null ? Number(activeProof.day) : null }
        : null;

  const immersive = !lockedForMe && !hideHeroAndTitle && (tiles.length > 0 || momentStory !== null);
  // Edge to edge only for a photo card on the home feed; every other card keeps its rounded frame.
  const fullBleed = edgeToEdge && immersive && !chromeless;
  const momentAuthor = momentStory ? (user?.id != null && momentStory.user_id === user.id ? 'You' : momentStory.name || 'Member') : null;
  const likeLabelCount = likeCount > 0 ? formatCompactCount(likeCount) : null;
  const chatLabelCount = commentCount > 0 ? formatCompactCount(commentCount) : null;

  const kebab = (onPhoto: boolean) => (
    <div className="pointer-events-auto relative flex-shrink-0" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => setMoreMenuOpen((open) => !open)}
        aria-label="more options"
        aria-haspopup="menu"
        aria-expanded={moreMenuOpen}
        className={`flex h-11 w-11 items-center justify-center rounded-full transition ${onPhoto ? 'text-white drop-shadow' : 'text-[var(--muted)] hover:bg-[var(--card-muted)]'}`}
      >
        <MoreVertical className="h-5 w-5" />
      </button>
      {moreMenuOpen && <>
        <button type="button" aria-label="close more options menu" onClick={() => setMoreMenuOpen(false)} className="fixed inset-0 z-40 cursor-default" />
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-2xl border border-[var(--pact-hairline)] bg-[var(--pact-surface)] py-1.5 shadow-xl">
          {uploadAllowed && <button type="button" role="menuitem" onClick={() => { setMoreMenuOpen(false); openCamera(); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-[var(--pact-text)] transition hover:bg-white/5"><Camera className="h-4 w-4" />Add a moment{proofCount > 0 && <span className="ml-auto text-xs text-[var(--pact-text-faint)]">{formatCompactCount(proofCount)}</span>}</button>}
          {deletableMoment && pact.id != null && <button type="button" role="menuitem" onClick={() => { setMoreMenuOpen(false); setConfirmDeleteMoment(true); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-[var(--warn-text)] transition hover:bg-white/5"><Trash2 className="h-4 w-4" />Delete this moment</button>}
          {canReport && <button type="button" role="menuitem" onClick={() => { setMoreMenuOpen(false); setReportSheetOpen(true); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-[var(--warn-text)] transition hover:bg-white/5"><Flag className="h-4 w-4" />Report pact</button>}
        </div>
      </>}
      <BodyPortal>
        <DeleteMomentSheet
          open={confirmDeleteMoment && !!deletableMoment}
          day={deletableMoment?.day ?? null}
          busy={deletingMoment}
          onCancel={() => setConfirmDeleteMoment(false)}
          onConfirm={async () => {
            if (!deletableMoment || pact.id == null) return;
            const ok = await removeMoment({ pactId: Number(pact.id), ...deletableMoment });
            setConfirmDeleteMoment(false);
            if (ok) {
              setActiveProofIndex(0);
              toast.success('Moment deleted');
            }
          }}
        />
      </BodyPortal>
    </div>
  );

  const identity = (onPhoto: boolean) => (
    <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2.5" onClick={(event) => event.stopPropagation()}>
      {todayWatch ? (
        <span className={todayWatch.done ? 'cp-glow-green inline-flex' : 'inline-flex'}>
        <CircleWatch
          size={48}
          elapsed={todayWatch.elapsed}
          endsAt={todayWatch.endsAt}
          state={todayWatch.done ? 'done' : 'running'}
          title={todayWatch.done ? 'Checked in today' : `${todayWatch.leftLabel} left to check in today`}
        >
          <Avatar name={user?.full_name || user?.username || 'You'} avatarUrl={user?.avatar_url || null} size={30} />
        </CircleWatch>
        </span>
      ) : (
      <span className={`inline-flex h-[38px] w-[38px] shrink-0 overflow-hidden rounded-full ${onPhoto ? 'ring-2 ring-white/80' : ''}`}>
        {momentStory ? (
          <Avatar name={momentAuthor === 'You' ? user?.full_name || user?.username || 'You' : momentAuthor} avatarUrl={momentStory.avatar_url || (momentAuthor === 'You' ? user?.avatar_url : null) || null} size={38} />
        ) : creatorProfileHref ? (
          <UserAvatarLink name={creatorAvatarName} avatarUrl={creatorAvatarUrl} username={creatorUsername} size={38} stopPropagation />
        ) : (
          <Avatar name={creatorAvatarName} avatarUrl={creatorAvatarUrl} size={38} />
        )}
      </span>
      )}
      <div className="min-w-0" style={onPhoto ? { color: '#fff', textShadow: '0 1px 6px rgba(0,0,0,0.45)' } : undefined}>
        <div className={`truncate text-[15.5px] font-extrabold ${onPhoto ? '' : 'text-[var(--ink)]'}`}>{momentStory ? momentAuthor : creatorLabel === 'You' ? 'You' : pact.creator_full_name || `@${creatorLabel}`}</div>
        {headerSub && <div className={`truncate text-[12px] ${onPhoto ? '' : 'text-[var(--muted)]'}`} style={onPhoto ? { opacity: 0.92 } : undefined}>{headerSub}</div>}
      </div>
    </div>
  );

  // Days counted toward finishing (posted + rest days), for the progress line on the photo.
  const finishNeeded = Number(pact.days_required ?? 0) || (totalDays ? Math.ceil(0.75 * totalDays) : 0);
  const finishDone = Math.min(finishNeeded || Infinity, Number(pact.days_completed ?? 0) + restDays);
  // One wording for the feed and the pact page; says "6 of 23 days posted" once finishing can't happen in the days left.
  const finish = pactEnded ? null : finishLine({ needed: finishNeeded, done: finishDone, dayNo: dayNo || 1, totalDays, postedToday: Boolean(postedToday) });
  const progressShare = pactEnded
    ? (finishedPact ? 1 : totalDays ? Math.min(1, finishDone / Math.max(1, finishNeeded)) : 0)
    : totalDays ? Math.min(1, Math.max(0.02, dayNo / totalDays)) : 0;
  const mediaCaption = (
    // In the flow of the tile, under the header, so a long title makes the tile taller
    // instead of pushing the time pill up into the "You · Public" header.
    <div className="pointer-events-none relative mt-auto pb-4 pl-4 pr-[76px] pt-3" style={{ color: '#fff' }}>
      {(todayWatch || pactEnded || privateTag || watch || (showMomentum && !pactEnded)) && (
        <div className="cp-rise-1 flex flex-wrap items-center gap-1.5">
          {pactEnded && (
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-extrabold" style={{ background: finishedPact ? '#16A34A' : '#B42318' }}>
              {finishedPact ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : null}
              {finishedPact ? 'Completed' : endedShort(pact.end_date)}
            </span>
          )}
          {todayWatch && (
            <span
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-extrabold tabular-nums"
              style={
                todayWatch.done
                  ? { color: '#fff', backgroundColor: '#16A34A' }
                  : todayWatch.endsAt - Date.now() < 3 * 3_600_000
                    ? { color: '#17181D', backgroundColor: '#FFD23F' }
                    : { color: '#fff', backgroundColor: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)' }
              }
            >
              {todayWatch.done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : null}
              {todayWatch.done ? 'Done today' : `${todayWatch.leftLabel} left today`}
            </span>
          )}
          {showMomentum && !pactEnded && (
            <span className="rounded-full px-2.5 py-1 text-[12.5px] font-extrabold" style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)' }}>
              <Flame className="cp-flame-outer inline-block size-3.5 align-[-2px]" strokeWidth={2.6} fill="#FDBA74" color="#F97316" aria-hidden="true" /> On a roll
            </span>
          )}
          {watch ? (
            <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12.5px] font-extrabold text-[var(--navy)]">
              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
              Watching
            </span>
          ) : (
            privateTag && (
              <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12.5px] font-extrabold text-[var(--navy)]">
                <Lock className="size-3" strokeWidth={2.6} aria-hidden="true" />
                {privateTag}
              </span>
            )
          )}
        </div>
      )}
      <h2 className="cp-rise-2 mt-2 line-clamp-2 text-balance text-[30px] font-extrabold leading-[1.04] tracking-[-0.035em]" style={{ color: '#fff', textShadow: '0 2px 14px rgba(0,0,0,0.5)' }}>
        {cleanTitle(pact.title)}
      </h2>
      {(postedText || tiles.length > 1 || (tiles.length === 0 && !momentStory && !pactEnded)) && (
        <p className="cp-rise-2 mt-1 text-[13.5px] font-semibold" style={{ color: 'rgba(255,255,255,0.85)' }}>
          {tiles.length === 0 && !momentStory && !pactEnded
            ? 'No moments yet'
            : [postedText, tiles.length > 1 ? `moment ${Math.min(activeProofIndex + 1, tiles.length)} of ${tiles.length}` : null].filter(Boolean).join(' · ')}
        </p>
      )}
      {totalDays > 0 && (
        <div className="cp-rise-3 mt-3">
          <div className="flex justify-between gap-2 text-[12.5px] font-extrabold" style={{ color: 'rgba(255,255,255,0.92)' }}>
            <span>{badgeText}</span>
            {finish && <span className="truncate">{finish.long}</span>}
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
            <div className="cp-fill-x h-full rounded-full" style={{ width: `${Math.round(progressShare * 100)}%`, background: pactEnded && !finishedPact ? '#F87171' : '#22C55E' }} />
          </div>
        </div>
      )}
    </div>
  );

  // Under the photo (photo-first card): status chip, title, day line and a thin progress bar.
  const statusChip = pactEnded ? (
    <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-extrabold ${finishedPact ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FEE4E2] text-[#912018]'}`}>
      {finishedPact ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : null}
      {finishedPact ? 'Completed' : endedShort(pact.end_date)}
    </span>
  ) : todayWatch ? (
    <span
      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-extrabold tabular-nums ${
        todayWatch.done
          ? 'bg-[#DCFCE7] text-[#166534]'
          : todayWatch.endsAt - Date.now() < 3 * 3_600_000
            ? 'bg-[#FFD23F] text-[#17181D]'
            : 'bg-[var(--card-muted)] text-[var(--ink)]'
      }`}
    >
      {todayWatch.done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : null}
      {todayWatch.done ? 'Done today' : `${todayWatch.leftLabel} left today`}
    </span>
  ) : null;
  // Instagram-style dots under the photo: at most five, the window sliding with the swipe.
  const photoDots = (() => {
    const count = tiles.length;
    const windowSize = Math.min(5, count);
    const start = Math.max(0, Math.min(count - windowSize, activeProofIndex - 2));
    return Array.from({ length: windowSize }, (_, i) => {
      const index = start + i;
      const atEdge = count > 5 && ((i === 0 && start > 0) || (i === windowSize - 1 && start + windowSize < count));
      return { index, active: index === activeProofIndex, size: index === activeProofIndex ? 7 : atEdge ? 4 : 6 };
    });
  })();
  // One mark per day for pacts up to about six weeks, a plain bar for longer ones.
  const segmented = totalDays > 0 && totalDays <= 45;
  const progressRight = pactEnded ? badgeText : dayNo && totalDays ? `Day ${dayNo}/${totalDays}` : null;
  const progressLeft = pactEnded
    ? null
    : showMomentum
      ? (
          <span className="inline-flex items-center gap-1">
            <Flame className="size-3.5" strokeWidth={2.6} fill="#FDBA74" color="#F97316" aria-hidden="true" />
            On a roll
          </span>
        )
      : todayWatch && !todayWatch.done
        ? `${todayWatch.leftLabel} left today`
        : todayWatch?.done
          ? 'Done today'
          : null;
  const belowPhotoCaption = (
    <div className="px-3.5 pt-0.5">
      {/* The pact's name, bold, so it's clear what this pact is about. */}
      <h2 className="line-clamp-2 text-[16px] font-extrabold leading-[1.3] tracking-[-0.01em] text-[var(--ink)]">{cleanTitle(pact.title)}</h2>
      {(watch || privateTag) && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {watch ? (
            <span className="flex items-center gap-1 rounded-full bg-[var(--navy)]/10 px-2.5 py-0.5 text-[12px] font-extrabold text-[var(--navy)]">
              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
              Watching
            </span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-[var(--navy)]/10 px-2.5 py-0.5 text-[12px] font-extrabold text-[var(--navy)]">
              <Lock className="size-3" strokeWidth={2.6} aria-hidden="true" />
              {privateTag}
            </span>
          )}
        </div>
      )}
      {totalDays > 0 && (
        <>
          <div className="mt-2.5 flex items-center gap-2.5">
            {segmented && !pactEnded ? (
              <div className="flex flex-1 gap-[2px]" aria-hidden="true">
                {Array.from({ length: totalDays }, (_, i) => {
                  const dayIndex = i + 1;
                  const background =
                    dayIndex < dayNo || (dayIndex === dayNo && postedToday)
                      ? '#16A34A'
                      : dayIndex === dayNo
                        ? 'var(--pacts)'
                        : 'var(--hairline)';
                  return <span key={i} className="h-1 flex-1 rounded-[2px]" style={{ background }} />;
                })}
              </div>
            ) : (
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--ink)]/10" aria-hidden="true">
                <div className="cp-fill-x h-full rounded-full" style={{ width: `${Math.round(progressShare * 100)}%`, background: pactEnded && !finishedPact ? '#F87171' : '#16A34A' }} />
              </div>
            )}
            {progressRight && <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--ink)]">{progressRight}</span>}
          </div>
          {(progressLeft || finish) && (
            <div className="mt-1 flex justify-between gap-2 text-[12px] font-medium text-[var(--muted)]">
              <span className="truncate">{progressLeft}</span>
              {finish && <span className="shrink-0">{finish.short}</span>}
            </div>
          )}
        </>
      )}
    </div>
  );

  // Under the card: one full-width "Post Day N" until today's moment is in (after
  // that it's the small Add in the action row), or Join for people outside the pact; Tip beside it.
  const showPostButton = showAddPill && !postedToday;
  const bottomActions = (showPostButton || (showJoinCta && !showAddPill) || !isCreator || (watch && watchNew > 0)) ? (
    // empty:hidden: with no button and no tips there is nothing to show, so no blank strip.
    <div className={`flex items-center gap-2 px-3 pb-3 pt-3 empty:hidden ${showPostButton || (showJoinCta && !showAddPill) ? '' : 'justify-end'}`} onClick={(event) => event.stopPropagation()}>
      {watch && watchNew > 0 && (
        <span className="flex h-11 items-center gap-1.5 rounded-full bg-[var(--navy)]/10 px-3 text-[13px] font-extrabold text-[var(--navy)]">
          <span className="size-2 rounded-full bg-[var(--navy)]" aria-hidden="true" />
          {watchNew} new
        </span>
      )}
      {showPostButton ? (
        <button type="button" onClick={openCamera} className="cp-btn-shine cp-inline flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--pacts)] text-[15px] font-extrabold text-white transition active:scale-[0.98]" style={{ boxShadow: '0 10px 22px -12px rgba(47,107,255,0.9)', ['--cp-r' as string]: '24px' }}>
          <Camera className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          Post Day {dayNo || 1}{todayWatch && !todayWatch.done ? ` · ${todayWatch.leftLabel} left` : ''}
        </button>
      ) : showJoinCta && !showAddPill ? (
        <button type="button" onClick={handleJoinPact} disabled={showJoinedState || isJoining} aria-label={showJoinedState ? 'Joined' : 'Join pact'} className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-extrabold transition active:scale-[0.98] ${showJoinedState ? 'border border-[var(--hairline)] bg-[var(--card-muted)] text-[var(--muted)]' : 'bg-[var(--pacts)] text-white'} ${isJoining ? 'opacity-70' : ''}`}>
          {showJoinedState && <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />}
          {showJoinedState ? 'Joined' : isJoining ? 'Joining…' : 'Join this pact'}
        </button>
      ) : null}
      {!isCreator && (
        <TipButton
          variant="soft"
          creatorId={pact.creator_id ?? pact.user_id ?? pact.creator?.id}
          creatorName={pact.creator_full_name || creatorLabel}
          creatorAvatarUrl={creatorAvatarUrl}
          context={pact.title}
          count={Number(pact.tip_count ?? 0)}
          pactId={Number(pact.id)}
          tipsEnabled={typeof pact.creator_tips_enabled === 'boolean' ? pact.creator_tips_enabled : undefined}
          locked={Boolean(pact.media_locked)}
        />
      )}
    </div>
  ) : null;

  const actionBarSocial = (
    <div className="flex items-center px-1 pt-1" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => void handleLikeTap()}
        aria-label={liked ? 'unlike this pact' : 'like this pact'}
        aria-pressed={liked}
        className={`flex h-11 items-center gap-1.5 px-2 text-[14px] font-extrabold transition ${liked ? 'text-[var(--like)]' : 'text-[var(--ink)]'} ${isLikeBouncing ? 'scale-110' : 'scale-100'}`}
        style={{ transitionDuration: '150ms' }}
      >
        <span className="relative inline-flex">
          <Heart className="h-6 w-6" strokeWidth={2} fill={liked ? 'var(--like)' : 'none'} />
          {liked && isLikeBouncing && (
            <span className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="cp-spark cp-spark-like" style={{ ['--a' as string]: `${i * 60}deg` }} />
              ))}
            </span>
          )}
        </span>
        {likeLabelCount}
      </button>
      <button type="button" onClick={() => setCommentSheetOpen(true)} aria-label="open chat" className="flex h-11 items-center gap-1.5 px-2 text-[14px] font-extrabold text-[var(--ink)] transition active:scale-95">
        <MessageCircle className="h-[23px] w-[23px]" strokeWidth={2} />
        {chatLabelCount}
      </button>
      <button type="button" onClick={() => void handleCopyShareLink()} aria-label="share pact" className="flex h-11 w-11 items-center justify-center text-[var(--ink)] transition active:scale-95">
        <Share className="h-[21px] w-[21px]" strokeWidth={2} />
      </button>
    </div>
  );

  const actionBar = (floating: boolean) => (
    <div
      className={`flex items-center ${floating ? 'absolute inset-x-2.5 bottom-2.5 h-[50px] rounded-full pl-0.5 pr-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.25)]' : 'px-1 py-0.5'}`}
      style={floating ? { backgroundColor: 'rgba(251,248,241,0.96)' } : undefined}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => void handleLikeTap()}
        aria-label={liked ? 'unlike this pact' : 'like this pact'}
        aria-pressed={liked}
        className={`flex h-11 items-center gap-1.5 px-2 text-[14px] font-extrabold transition ${liked ? 'text-[var(--like)]' : 'text-[var(--ink)]'} ${isLikeBouncing ? 'scale-110' : 'scale-100'}`}
        style={{ transitionDuration: '150ms' }}
      >
        <span className="relative inline-flex">
          <Heart className="h-6 w-6" strokeWidth={2} fill={liked ? 'var(--like)' : 'none'} />
          {liked && isLikeBouncing && (
            <span className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="cp-spark cp-spark-like" style={{ ['--a' as string]: `${i * 60}deg` }} />
              ))}
            </span>
          )}
        </span>
        {likeLabelCount}
      </button>
      <button type="button" onClick={() => setCommentSheetOpen(true)} aria-label="open chat" className="flex h-11 items-center gap-1.5 px-2 text-[14px] font-extrabold text-[var(--ink)] transition active:scale-95">
        <MessageCircle className="h-[23px] w-[23px]" strokeWidth={2} />
        {chatLabelCount}
      </button>
      <button type="button" onClick={() => void handleCopyShareLink()} aria-label="share pact" className="flex h-11 w-11 items-center justify-center text-[var(--ink)] transition active:scale-95">
        <Share className="h-[21px] w-[21px]" strokeWidth={2} />
      </button>
      <div className="ml-auto flex items-center gap-1.5">
      {watch && watchNew > 0 && (
        <span className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--navy)]/10 px-3 text-[13px] font-extrabold text-[var(--navy)]">
          <span className="size-2 rounded-full bg-[var(--navy)]" aria-hidden="true" />
          {watchNew} new
        </span>
      )}
      {!isCreator && (
        <TipButton
          variant="soft"
          creatorId={pact.creator_id ?? pact.user_id ?? pact.creator?.id}
          creatorName={pact.creator_full_name || creatorLabel}
          creatorAvatarUrl={creatorAvatarUrl}
          context={pact.title}
          count={Number(pact.tip_count ?? 0)}
          pactId={Number(pact.id)}
          tipsEnabled={typeof pact.creator_tips_enabled === 'boolean' ? pact.creator_tips_enabled : undefined}
          locked={Boolean(pact.media_locked)}
        />
      )}
        {showAddPill && (
          <button type="button" onClick={openCamera} aria-label={postedToday ? 'Add another moment' : `Post Day ${dayNo || 1}`} className="group flex h-11 items-center">
            {postedToday ? (
              <span className="flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-[var(--navy)] px-3 text-[13px] font-extrabold text-[var(--navy)] transition group-active:scale-95">
                <Camera className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                Add
              </span>
            ) : (
              <span className="cp-inline flex h-9 items-center gap-1.5 rounded-full bg-[var(--navy)] px-3.5 text-[13px] font-extrabold text-white transition group-hover:bg-[var(--navy-hover)] group-active:scale-95" style={{ boxShadow: '0 6px 14px -6px rgba(31,58,147,0.6)', ['--cp-r' as string]: '18px', ['--cp-inline-gap' as string]: '2.5px', ['--cp-inline-w' as string]: '1.25px' }}>
                <Camera className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                Post Day {dayNo || 1}
              </span>
            )}
          </button>
        )}
        {!showAddPill && showJoinCta && (
          <button type="button" onClick={handleJoinPact} disabled={showJoinedState || isJoining} aria-label={showJoinedState ? 'Joined' : 'Join pact'} className="group flex h-11 items-center">
            <span className={`flex h-9 items-center gap-1.5 rounded-full px-5 text-[13px] font-bold transition group-active:scale-95 ${showJoinedState ? 'border border-[var(--hairline)] bg-[var(--card-muted)] text-[var(--muted)]' : 'bg-[var(--navy)] text-white group-hover:bg-[var(--navy-hover)]'} ${isJoining ? 'opacity-70' : ''}`}>
              {showJoinedState && <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />}
              {showJoinedState ? 'Joined' : isJoining ? 'Joining…' : 'Join'}
            </span>
          </button>
        )}
        {!showAddPill && !showJoinCta && !joinAllowed && !showJoinedState && voteActionsVisible && canSkip && (
          <button type="button" onClick={() => void completeVote('skip')} disabled={isVoting} className="flex h-11 items-center px-3 text-[13px] font-semibold text-[var(--muted)] transition hover:text-[var(--ink)] disabled:opacity-50">Skip</button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* No press-shrink on the card: it moved the photo under the finger mid-swipe. */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={handleCardNavigate}
        className={`${chromeless ? '' : 'pact-card'} group relative cursor-pointer transition-colors hover:border-[var(--pact-violet)]/60 ${
          fullBleed ? 'mx-0 rounded-none sm:rounded-[26px]' : `mx-1.5 sm:mx-0 ${chromeless ? '' : 'rounded-[26px] shadow-[0_10px_30px_-18px_rgba(23,24,29,0.45)]'}`
        } ${moreMenuOpen ? 'overflow-visible' : 'overflow-hidden'}`}
      >
        {lockedForMe ? (
          <>
            <div className="flex items-center gap-2.5 pb-2 pl-3.5 pr-0.5 pt-2">
              {identity(false)}
              {kebab(false)}
            </div>
            <div className="line-clamp-2 px-4 pb-2.5 text-[18px] font-extrabold leading-[1.2] tracking-[-0.02em]" style={{ color: 'var(--ink)' }}>{cleanTitle(pact.title)}</div>
            <div className="relative mx-3 overflow-hidden rounded-[18px]">
              <LockedMedia pact={pact} variant="card" />
            </div>
            {actionBar(false)}
          </>
        ) : immersive ? (
          /* Instagram-style: header, the photo edge to edge, the action row, the pact's
             name in bold, its progress, one comment. Swipes are the browser's own
             scroll-snap inside PactGallery; a tap opens the pact on the photo on screen. */
          <>
          <div className="flex items-center gap-2.5 pb-2 pl-3.5 pr-0.5 pt-2">
            {identity(false)}
            {kebab(false)}
          </div>
          {/* The photo carries the inner line, framed like a print (see .cp-inline). */}
          <div className={`${tiles.length > 0 ? 'cp-inline' : ''} relative w-full select-none`} onClick={handleMediaTap} style={{ ...transformStyle, ['--cp-r' as string]: '16px', ['--cp-inline-gap' as string]: '8px' }}>
            {tiles.length > 0 ? (
              <PactGallery
                proofs={shownProofs}
                interactive={false}
                aspectClassName={edgeToEdge ? 'aspect-[4/5] cp-feed-photo' : 'aspect-[4/5]'}
                dotsPosition="none"
                hideProofBadge
                onActiveIndexChange={setActiveProofIndex}
              />
            ) : (
              <div className={`relative aspect-[4/5] w-full overflow-hidden cp-media-loading bg-[var(--ink)] ${edgeToEdge ? 'cp-feed-photo' : ''}`}>
                {isPhotoStory(momentStory!) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={momentStory!.video_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  // Plays by itself, sound off, while it's on screen; the button turns sound on.
                  <AutoPlayVideo src={momentStory!.video_url} className="absolute inset-0 h-full w-full object-cover" />
                )}
              </div>
            )}
            {/* Whose photo this is and which day it counts for: follows the swipe. */}
            {tiles.length > 0 && (slideDay || slideWho) && (
              <span className="pointer-events-none absolute bottom-3 left-3 flex max-w-[calc(100%-24px)] items-center gap-1.5 rounded-full bg-black/60 py-1 pl-1 pr-2.5 text-[12.5px] font-bold text-white">
                {slideDay && (
                  <span className="shrink-0 rounded-full bg-white px-1.5 py-px text-[11.5px] font-extrabold text-[var(--ink)]">Day {slideDay}</span>
                )}
                <span className="truncate">{[slideWho, slideWhen].filter(Boolean).join(' · ')}</span>
              </span>
            )}

            {heartBurst > 0 && (
              <span key={heartBurst} className="pointer-events-none absolute left-1/2 top-[42%] z-20 -ml-[60px] -mt-[60px]" aria-hidden="true">
                <Heart className="cp-heart-pop size-[120px]" fill="#FF3B5C" color="#FFFFFF" strokeWidth={1.2} />
              </span>
            )}
          </div>
            <div className="relative flex h-12 items-center pr-2.5">
              <div className="min-w-0 flex-1">{actionBarSocial}</div>
              {tiles.length > 1 && (
                <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1" aria-hidden="true">
                  {photoDots.map((dot) => (
                    <span
                      key={dot.index}
                      className="rounded-full transition-all duration-200"
                      style={{ width: dot.size, height: dot.size, background: dot.active ? 'var(--pacts)' : '#CFC9BD' }}
                    />
                  ))}
                </div>
              )}
              {pactEnded ? statusChip : showAddPill && postedToday ? (
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); openCamera(); }}
                  aria-label="Add another moment"
                  className="flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-[var(--pacts)] px-3 text-[13px] font-extrabold text-[var(--pacts-ink)] transition active:scale-95"
                >
                  <Camera className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  Add
                </button>
              ) : null}
            </div>
            {belowPhotoCaption}
            {!chromeless && (
              <CardConversation
                pactId={Number(pact.id)}
                creatorName={String(creatorAvatarName || creatorLabel || '')}
                creatorId={pact.creator_id ?? null}
                question={pact.moment_question ?? null}
                topComment={pact.top_comment ?? null}
                commentCount={commentCount}
                onOpenComments={() => setCommentSheetOpen(true)}
                // The time is already on the photo's pill; say it once.
                postedAgo={tiles.length > 0 && (slideDay || slideWho) && slideWhen ? null : postedAgo(activeProof?.uploadedAt ?? momentStory?.created_at ?? null)}
              />
            )}
            {bottomActions}
          </>
        ) : (
          <>
            {hideHeroAndTitle ? (
              <div className="flex items-center gap-2.5 pb-1 pl-3.5 pr-0.5 pt-2">
                {identity(false)}
                {kebab(false)}
              </div>
            ) : (
              // No moments yet: the same dark tile as every card, about half height so a
              // list of new pacts isn't a wall of empty frames. Header and caption stack
              // in the flow (not pinned to the edges), so a two-line title grows the tile
              // rather than sliding the time pill under the header.
              <div
                className="cp-inline-top relative flex min-h-[200px] w-full flex-col overflow-hidden"
                onClick={handleMediaTap}
                style={{ ...transformStyle, background: 'var(--navy)', ['--cp-r' as string]: '26px' }}
              >
                <div className="pointer-events-none flex items-center gap-2.5 pl-3.5 pr-0.5 pt-2">
                  {identity(true)}
                  {kebab(true)}
                </div>
                {mediaCaption}
              </div>
            )}
            {actionBar(false)}
          </>
        )}
        {likeError && (
          <div role="status" aria-live="polite" className="px-3.5 pb-2 pt-1 text-xs text-[var(--warn-text)]">
            {likeError}
          </div>
        )}

        {!isParticipant && !isCreator && onStartOwnVersion && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 pb-3 pt-2" onClick={(event) => event.stopPropagation()}>
            {!joinAllowed && <span className="text-[11px] text-[var(--pact-text-faint)]">{joinBlockMessage[pact.join_block_reason] || 'Joining is unavailable'}</span>}
            <button type="button" onClick={() => onStartOwnVersion()} className="text-[11px] font-semibold text-[var(--pact-text-dim)] underline underline-offset-2">Start my own version</button>
          </div>
        )}

        {/* Mutual-goal matching only where people are browsing for company
            (Discover). Kept off the main feed card to keep it quiet. */}
        {/* The wrapper only when there are matches: an empty one left a blank band under the actions. */}
        {!isCreator && isPublicPact && goalMatches.length > 0 && (
          <div className="px-3 pb-2.5 pt-2">
            <GoalMatchStrip
              matches={goalMatches}
              totalCount={goalMatchesTotal}
              category={pact.category}
              variant="discover"
              onStartCircle={handleStartCircleWithMatches}
            />
          </div>
        )}
      </motion.div>


      {captureOpen && (
        <BodyPortal>
          <StoryCaptureSheet isOpen onClose={() => setCaptureOpen(false)} pactId={Number(pact.id)} pactTitle={pact.title} notePrompt={dayNotePromptFor(pact)} metricUnit={metricUnit(pact?.title)} />
        </BodyPortal>
      )}

      <CommentsBottomSheet
        pactId={pact.id}
        pactTitle={pact.title}
        commentCount={commentCount}
        isOpen={commentSheetOpen}
        onClose={() => setCommentSheetOpen(false)}
        onCountChange={setLiveCommentCount}
        question={pact.moment_question ?? null}
        askerName={isOwnPact ? 'You' : String(creatorAvatarName || creatorLabel || 'They').split(/\s+/)[0]}
        creatorId={pact.creator_id ?? null}
      />

      {reportSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-3 pb-3 backdrop-blur-sm">
          <button
            type="button"
            aria-label="close report sheet"
            className="absolute inset-0 cursor-default"
            onClick={() => setReportSheetOpen(false)}
          />

          <div className="cp-inline-top relative z-10 w-full max-w-md overflow-hidden rounded-t-[28px] bg-[var(--ink)] text-white shadow-2xl [--cp-r:28px]">
            <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-white/20" />
            <div className="px-5 pb-5 pt-4">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-white/50">Report this pact</p>
                  <h3 className="mt-2 text-2xl font-black">Report this pact</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReportSheetOpen(false)}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80 transition hover:bg-white/10"
                >
                  close
                </button>
              </div>

              <div className="space-y-3">
                {REPORT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => void handleReport(option.value)}
                    className="flex w-full items-center justify-between gap-4 rounded-[24px] border border-white/8 bg-white/5 px-4 py-4 text-left transition hover:border-[var(--line)] hover:bg-white/8"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-white">{option.title}</span>
                      <span className="mt-1 block text-sm leading-5 text-white/60">{option.description}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-white/40" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
