'use client';

import CouldntReach, { StillConnecting } from '@/components/ui/CouldntReach';
import { isTransientError } from '@/lib/transient';
import React from 'react';
import { useParams } from 'next/navigation';
import { Globe, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import DetailPageHeader from '@/components/DetailPageHeader';
import DareCard from '@/components/DareCard';
import DareStoryCard from '@/components/dares/DareStoryCard';
import DareTalk from '@/components/dares/DareTalk';
import OpenDarePeople from '@/components/dares/OpenDarePeople';
import { useSeedBackHistory } from '@/hooks/useSeedBackHistory';
import { useDareDetail } from '@/hooks/useDareQueries';
import { useShareDare } from '@/hooks/useDareMutations';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { announceCheer, announceDareOn, firstLookAtCheer, firstLookAtYes } from '@/lib/dareOn';
import { buildDareCard } from '@/lib/dareShareCard';
import { creatorFace, dareRole, dareState, firstName, recipientFace } from '@/lib/dareView';

export default function DareDetailPage() {
  const params = useParams();
  const dareId = parseInt(params.id as string);
  const { user, isInitialized } = useRequireAuth();
  useSeedBackHistory('/dares');

  // Gate on auth: this page can mount before the session is restored.
  const dareQuery = useDareDetail(dareId, { enabled: isInitialized });
  const share = useShareDare();
  const [sharing, setSharing] = React.useState(false);
  const dare = dareQuery.data?.data;

  // The first time you open your dare after they said yes (usually from the notification),
  // or if they say yes while you're looking at it: "Akshay's in!".
  const userId = user?.id != null ? Number(user.id) : null;
  React.useEffect(() => {
    if (!dare || userId == null || !dare.accepted_at || dare.is_official || dare.is_open) return;
    if (dareRole(dare, userId) !== 'creator' || dareState(dare) !== 'in_progress' || dare.asked_again) return;
    if (firstLookAtYes(userId, dare.id)) announceDareOn({ dare, side: 'creator' });
  }, [dare, userId]);

  // Each cheer gets its page of confetti, from the notification or live if the dare is open.
  const cheers = dare?.cheer?.count ?? 0;
  React.useEffect(() => {
    if (!dare || userId == null || !cheers || dareRole(dare, userId) !== 'doer' || dareState(dare) !== 'in_progress') return;
    if (firstLookAtCheer(userId, dare.id, cheers)) announceCheer({ dares: [dare], side: 'doer', count: cheers });
  }, [dare, userId, cheers]);

  if (!isInitialized || dareQuery.isLoading) {
    return (
      <main id="main" className="min-h-screen bg-[var(--paper)]">
        <DetailPageHeader title="Loading dare…" fallbackHref="/dares" />
        <div className="mx-auto max-w-2xl px-[10px] py-4 sm:px-6">
          <div className="pact-shimmer aspect-[4/5] rounded-[22px]" />
        </div>
        {dareQuery.failureCount >= 2 && <StillConnecting />}
      </main>
    );
  }

  // The server didn't answer: that says nothing about the dare.
  if (!dare && dareQuery.isError && isTransientError(dareQuery.error)) return <CouldntReach backHref="/dares" onRetry={() => void dareQuery.refetch()} />;

  if (!dare) {
    return (
      <main id="main" className="min-h-screen bg-[var(--paper)]">
        <DetailPageHeader title="Dare" backHref="/dares" />
        <div className="mx-auto flex min-h-[60vh] max-w-2xl items-center justify-center px-6 text-center">
          <div>
            <p className="text-[16px] font-extrabold text-[var(--ink)]">This dare isn&apos;t available</p>
            <p className="mt-2 text-[13px] text-[var(--muted)]">It may be private to the two people in it, or it was removed.</p>
          </div>
        </div>
      </main>
    );
  }

  const role = dareRole(dare, user?.id);
  const state = dareState(dare);
  const creator = creatorFace(dare);
  const recipient = recipientFace(dare);
  const involved = role !== 'viewer';
  // A CirclePact dare is everyone's own run, so it can't go to Discover (audit CP-02).
  const canShare = role === 'doer' && state === 'completed' && !dare.is_official;
  const shareWin = async () => {
    if (!dare || sharing) return;
    setSharing(true);
    try {
      const blob = await buildDareCard({
        title: dare.title,
        byName: firstName(creator.name),
        doerName: firstName(recipient?.name ?? 'They'),
        photoUrl: dare.proof_type === 'video' ? null : dare.proof_url,
      });
      const file = new File([blob], 'circlepact-dare.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${firstName(recipient?.name ?? 'I')} did the dare: ${dare.title}` });
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = file.name;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 2000);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') toast.error("Couldn't make the picture. Try again.");
    } finally {
      setSharing(false);
    }
  };
  const canUnshare = involved && Boolean(dare.shared_publicly) && !dare.is_official;

  return (
    <main id="main" className="min-h-screen bg-[var(--paper)] pb-[120px] text-[var(--ink)]">
      <DetailPageHeader title="Dare" fallbackHref="/dares" />
      <div className="mx-auto max-w-2xl space-y-4 px-[10px] py-3 sm:px-6">
        <DareCard dare={dare} variant="detail" />

        {involved && dare.talk && <DareTalk key={dare.id} dare={dare} role={role} />}

        {/* Not on a copy someone shared to Discover: that opens one person's proof, not the dare. */}
        {dare.proofs_shared && (dare.is_open || role !== 'viewer') && <OpenDarePeople openDareId={dare.is_open ? dare.id : dare.open_dare_id} mineAbove={!dare.is_open} />}

        {role === 'doer' && state === 'completed' && (
          <button
            type="button"
            onClick={() => void shareWin()}
            disabled={sharing}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[14.5px] font-extrabold text-white transition active:scale-[0.98] disabled:opacity-60"
          >
            <Share2 className="size-4" strokeWidth={2.4} aria-hidden="true" />
            {sharing ? 'Making your picture…' : 'Share your win'}
          </button>
        )}

        <DareStoryCard dare={dare} role={role} />

        {(canShare || canUnshare) && (
          <div role="region" className="flex items-center gap-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] px-4 py-3" aria-label="Discover">
            <Globe className="size-5 shrink-0 text-[var(--navy)]" strokeWidth={2} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-extrabold">{dare.shared_publicly ? 'Showing in Discover' : 'Show in Discover'}</p>
              <p className="text-[12.5px] leading-[1.4] text-[var(--muted)]">
                {dare.shared_publicly
                  ? 'Anyone on CirclePact can see the proof. The reward is never shown.'
                  : `Let people see you did it. ${firstName(creator.name)}'s name shows as the one who dared you; the reward stays private.`}
              </p>
            </div>
            {dare.shared_publicly ? (
              <button
                type="button"
                disabled={share.isPending}
                onClick={() => share.mutate({ dareId: dare.id, shared: false })}
                className="h-11 shrink-0 rounded-full border border-[var(--line)] px-4 text-[13px] font-extrabold disabled:opacity-50"
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                disabled={share.isPending}
                onClick={() => share.mutate({ dareId: dare.id, shared: true })}
                className="h-11 shrink-0 rounded-full bg-[var(--navy)] px-4 text-[13px] font-extrabold text-white disabled:opacity-50"
              >
                Share
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
