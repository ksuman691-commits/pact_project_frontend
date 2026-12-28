'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import toast from 'react-hot-toast';
import EmptyTicket from '@/components/ui/EmptyTicket';
import DetailPageHeader from '@/components/DetailPageHeader';
import PactMomentsDetail from '@/components/PactMomentsDetail';
import TakenDownPact from '@/components/pacts/TakenDownPact';
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet';
import type { PostStart } from '@/components/pacts/PostChoices';
import { textAudience } from '@/lib/api/pactTexts';
import CommentsBottomSheet from '@/components/CommentsBottomSheet';
import type { CommentPhoto } from '@/components/CommentSection';
import { usePact, usePactProofs } from '@/hooks/usePacts';
import { useAuthStore } from '@/store/auth';
import { pactService } from '@/services/api';
import { markWatchingSeen } from '@/lib/api/access';
import { getPactProgress } from '@/lib/pactProgress';
import { isTransientError } from '@/lib/transient';
import { pactLocalToday, resolvePactCompletionViewState } from '@/lib/pactCompletionState';
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory';
import { startsWhen } from '@/lib/startsWhen';
import { usePendingMoments } from '@/lib/pendingMoments';
import { shareUrl } from '@/lib/siteUrl';
import { countsWeeks } from '@/lib/pactWhen';

/** While the pact loads: the same full-screen dark frame the moment will fill, so nothing jumps. */
function PactDetailSkeleton() {
  return (
    <main id="main" className="min-h-[calc(100dvh-72px)] bg-[var(--paper)]" aria-busy="true" aria-label="Loading pact">
      <div className="relative w-full overflow-hidden bg-[#111216]" style={{ height: 'calc(100dvh - 72px)' }}>
        <div className="absolute inset-0 animate-pulse bg-[radial-gradient(120%_80%_at_30%_20%,#2A2C35_0%,#15161B_60%,#0E0F12_100%)]" />
        <div className="absolute left-3 top-3 size-11 rounded-full bg-white/10" />
        <div className="absolute left-4 right-16 top-[72px] h-7 rounded-full bg-white/10" />
        <div className="absolute left-4 top-[112px] h-4 w-40 rounded-full bg-white/10" />
        <div className="absolute bottom-24 left-4 h-5 w-48 rounded-full bg-white/10" />
        <div className="absolute bottom-10 left-4 right-4 h-10 rounded-full bg-white/10" />
      </div>
    </main>
  );
}

export default function PactDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [postStart, setPostStart] = useState<PostStart | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsDay, setCommentsDay] = useState<number | null>(null);
  const [commentsPhoto, setCommentsPhoto] = useState<CommentPhoto | null>(null);
  const [commentsAboveViewer, setCommentsAboveViewer] = useState(false);
  const [liveCommentCount, setLiveCommentCount] = useState<number | null>(null);
  const [focusCommentId, setFocusCommentId] = useState<number | null>(null);
  // ?comment=open (from "3 people answered your question"): open the comments, nothing to highlight.
  const [openCommentsFromLink, setOpenCommentsFromLink] = useState(false);
  // A comment notification opens the pact with ?comment=ID: show that comment, highlighted.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const param = url.searchParams.get('comment');
    const raw = Number(param);
    if (param === 'open') {
      setOpenCommentsFromLink(true);
    } else if (!Number.isFinite(raw) || raw <= 0) {
      return;
    } else {
      setFocusCommentId(raw);
    }
    url.searchParams.delete('comment');
    window.history.replaceState(window.history.state, '', url.pathname + (url.search ? url.search : '') + url.hash);
  }, []);
  const [joinedLocally, setJoinedLocally] = useState(false);
  const [joining, setJoining] = useState(false);
  const pactId = Number(params.id);
  const { data: pactData, isLoading, isError, error: pactError, failureCount, refetch: refetchPact } = usePact(pactId);
  const { data: momentsData, isError: momentsFailed } = usePactProofs(pactId, 50);

  const pact = pactData?.data;
  // Until the pact's own list of moments arrives, start from the ones the feed already
  // had (recent_proofs), so the page opens on the same picture instead of an empty card.
  // If the moments can't load (someone outside the pact's circle isn't allowed them), stop
  // waiting: the page shows the pact without them instead of an endless dark frame.
  const momentsLoading = momentsData === undefined && !momentsFailed;
  const feedProofs = pact?.recent_proofs;
  // Your just-posted moment shows here at once too, until the server's list has it.
  const pendingMoments = usePendingMoments(pactId);
  // Day 0 until the pact starts.
  const todayDay = pact?.current_day != null ? Number(pact.current_day) : startsWhen(pact) ? 0 : undefined;
  const moments = useMemo(
    () => {
      const server = momentsData?.data || (Array.isArray(feedProofs) ? feedProofs : []);
      const serverIds = new Set(server.map((moment: any) => moment.id));
      const local = pendingMoments
        .filter((moment) => !serverIds.has(moment.id))
        .map((moment) => ({
          id: moment.id,
          proof_url: moment.url,
          proof_type: moment.type,
          caption: moment.caption,
          gif: moment.gif,
          // Posted just now, so it counts for the pact's today.
          day_number: todayDay,
          uploaded_at: moment.uploadedAt,
          submitted_by: user?.id,
          username: moment.uploader,
          full_name: moment.uploaderName,
          avatar_url: user?.avatar_url,
          on_fire: user?.on_fire,
        }));
      return [...local, ...server]
        .map((moment: any) => ({
          id: moment.id,
          url: moment.proof_url || moment.file_url || undefined,
          type: moment.proof_type === 'video' ? 'video' : 'image',
          description: moment.caption || '',
          gif: moment.gif ?? null,
          commentCount: Number(moment.comment_count ?? (moment.caption || moment.gif ? 1 : 0)),
          day: moment.day_number,
          uploadedAt: moment.uploaded_at || moment.created_at,
          userId: moment.submitted_by || moment.user_id,
          username: moment.username || moment.submitted_by_username,
          authorName: moment.full_name || moment.name || moment.username || moment.submitted_by_username,
          avatarUrl: moment.avatar_url || undefined,
          onFire: Boolean(moment.on_fire),
          feeling: moment.feeling ?? null,
          metric: moment.metric_value ?? null,
        }))
        .sort((left: any, right: any) => new Date(right.uploadedAt || 0).getTime() - new Date(left.uploadedAt || 0).getTime());
    },
    [momentsData?.data, feedProofs, pendingMoments, user?.id, user?.avatar_url, todayDay],
  );
  // A paid watcher opening the pact clears its "new" count.
  const watchedByMe = pact?.media_access === 'approved';
  useEffect(() => {
    if (!watchedByMe || !pactId) return;
    markWatchingSeen(pactId)
      .then(() => queryClient.invalidateQueries({ queryKey: ['my-watching'] }))
      .catch(() => {});
  }, [watchedByMe, pactId, queryClient]);
  const participants = useMemo(() => pact?.participants || [], [pact?.participants]);
  const progress = pact ? getPactProgress(pact, moments) : { completed: 0, total: 7, missed: 0 };
  const completionView = pact ? resolvePactCompletionViewState(pact, new Date(), progress.completed) : null;
  const isCreator = Boolean(user && pact?.creator_id === user.id);
  const isParticipant = Boolean(user && (joinedLocally || pact?.is_joined_by_me || isCreator || participants.some((participant: any) => participant.id === user.id || participant.user_id === user.id)));
  const isEnded = pact?.status !== 'active' || completionView !== null;
  // The day note's placeholder changes with where the pact is (Day 1, a comeback, halfway…).
  const dayNotePrompt = (() => {
    let today: string | undefined;
    try {
      today = pact ? pactLocalToday(pact) : undefined;
    } catch {
      today = undefined;
    }
    return dayNotePromptFor(pact, today);
  })();
  // Once the pact is on screen, open the comments for a ?comment= link. Opening after the page
  // has mounted keeps the sheet's back-button history entry from being pushed twice.
  const openedFromLink = useRef(false);
  useEffect(() => {
    if ((focusCommentId || openCommentsFromLink) && pact && !openedFromLink.current) {
      openedFromLink.current = true;
      setCommentsAboveViewer(false);
      setCommentsOpen(true);
    }
  }, [focusCommentId, openCommentsFromLink, pact]);

  const joinPact = async (): Promise<boolean> => {
    if (!pact || joining || !pact.can_join) return false;
    setJoining(true);
    try {
      await pactService.join(pact.id);
      setJoinedLocally(true);
      await Promise.all([
        refetchPact(),
        queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
      ]);
      return true;
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not join this pact');
      return false;
    } finally {
      setJoining(false);
    }
  };

  const handleJoinAndAddMoment = async () => {
    if (await joinPact()) {
      setPostStart({ kind: 'camera' });
    }
  };

  const handleStartOwnVersion = () => {
    if (!pact) return;
    const params = new URLSearchParams();
    const goalText = pact.description || pact.title;
    if (goalText) params.set('note', goalText);
    if (pact.category) params.set('category', pact.category);
    params.set('pactId', String(pact.id));
    router.push(`/pacts/create?${params.toString()}`);
  };

  const handleInvite = async () => {
    if (!pact) return;
    const url = shareUrl(`/pacts/${pact.id}`);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      if (pact.visibility === 'private') {
        toast('Link copied — heads up, this pact is private so only people with access can open it', { icon: '🔒' });
      } else {
        toast.success('Invite link copied');
      }
    } catch {
      toast.error('Could not copy the link');
    }
  };

  const handleShareRecap = async () => {
    if (!pact) return;
    const url = shareUrl(`/pacts/${pact.id}`);
    if (navigator.share) {
      try {
        await navigator.share({ title: `${pact.title} — CirclePact`, url });
        return;
      } catch {
        // Native sharing may be unavailable or dismissed; use clipboard fallback.
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success('Recap link copied');
    } catch {
      toast.error('Could not share the recap');
    }
  };


  if (isLoading) {
    return (
      <>
        <PactDetailSkeleton />
        {failureCount >= 2 && (
          // Still trying: most often the server is waking up, which takes up to a minute.
          <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-1/2 z-30 flex justify-center px-6">
            <span className="rounded-full bg-black/60 px-4 py-2 text-[12.5px] font-semibold text-white backdrop-blur">
              Connecting… this can take up to a minute
            </span>
          </div>
        )}
      </>
    );
  }

  if (isError && isTransientError(pactError)) {
    // The server didn't answer (or is still starting): not the same as a missing pact.
    return (
      <>
        <DetailPageHeader title="Couldn't load" backHref="/feed" maxWidthClassName="max-w-md" />
        <div className="flex min-h-[calc(100dvh-60px)] items-center justify-center bg-[var(--paper)] px-4">
          <div className="w-full max-w-sm">
            <EmptyTicket tone="over" icon={<WifiOff className="size-8" strokeWidth={1.9} aria-hidden="true" />} title="Couldn't reach CirclePact" body="The server is taking too long to answer. Check your connection and try again.">
              <button type="button" onClick={() => void refetchPact()} className="h-12 rounded-full bg-[var(--navy)] px-7 text-[13.5px] font-extrabold text-white">
                Try again
              </button>
            </EmptyTicket>
          </div>
        </div>
      </>
    );
  }

  if (isError || !pact) {
    return (
      <>
        <DetailPageHeader title="Pact not found" backHref="/feed" maxWidthClassName="max-w-md" />
        <div className="flex min-h-[calc(100dvh-60px)] items-center justify-center bg-[var(--paper)] px-4">
          <div className="w-full max-w-sm">
            <EmptyTicket tone="over" title="This pact isn't here" body="It may have been deleted, or it's only for the people in it.">
              <button type="button" onClick={() => router.push('/feed')} className="h-12 rounded-full bg-[var(--navy)] px-7 text-[13.5px] font-extrabold text-white">
                Go to Home
              </button>
            </EmptyTicket>
          </div>
        </div>
      </>
    );
  }

  if (pact.taken_down) {
    return <TakenDownPact title={pact.title} takenDown={pact.taken_down} />;
  }

  return (
    <>
      <PactMomentsDetail
        pact={pact}
        moments={moments}
        momentsLoading={momentsLoading}
        participants={participants}
        progress={progress}
        isEnded={isEnded}
        viewerId={user?.id}
        isParticipant={isParticipant}
        canJoin={Boolean(pact.can_join)}
        joinBlockReason={pact.join_block_reason}
        isJoining={joining}
        onJoin={() => void handleJoinAndAddMoment()}
        onStartOwnVersion={handleStartOwnVersion}
        onInvite={() => void handleInvite()}
        onAddMoment={setPostStart}
        // Go again starts a fresh pact through the normal flow, carrying over only the name.
        onRestart={() => router.push(`/pacts/create?note=${encodeURIComponent(pact.title || '')}`)}
        onShareRecap={() => void handleShareRecap()}
        onComment={(aboveViewer = false, day = null, photo = null) => { setCommentsAboveViewer(aboveViewer); setCommentsDay(day); setCommentsPhoto(photo); setCommentsOpen(true) }}
      />
      <StoryCaptureSheet
        isOpen={postStart != null && !isEnded}
        start={postStart}
        onClose={() => setPostStart(null)}
        pactId={pact.id}
        pactTitle={pact.title}
        canJoin={Boolean(pact.can_join)}
        onJoin={joinPact}
        notePrompt={dayNotePrompt}
        metricUnit={metricUnit(pact.title)}
        starts={startsWhen(pact)}
        textAudience={textAudience(pact)}
      />
      <CommentsBottomSheet
        pactId={pact.id}
        pactTitle={pact.title}
        commentCount={liveCommentCount ?? Number(pact.comment_count ?? 0)}
        isOpen={commentsOpen}
        onClose={() => { setCommentsOpen(false); setFocusCommentId(null); }}
        onCountChange={setLiveCommentCount}
        aboveViewer={commentsAboveViewer}
        focusCommentId={focusCommentId}
        question={pact.moment_question ?? null}
        askerName={String(pact.creator_full_name || pact.creator_username || 'They').split(/\s+/)[0]}
        creatorId={pact.creator_id ?? null}
        weekly={countsWeeks(pact)}
        day={commentsDay}
        photo={focusCommentId ? null : commentsPhoto}
      />
    </>
  );
}
