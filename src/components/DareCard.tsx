'use client';

import { MarkProgress } from '@/components/brand/CircleMark';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, Clock, Flag, IndianRupee, Link2, LogOut, MoreHorizontal, Trash2, X, Zap } from 'lucide-react';
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet';
import { SettingsButton } from '@/components/profile/SettingsGroup';
import ReportDareSheet from '@/components/dares/ReportDareSheet';
import toast from 'react-hot-toast';
import type { Dare, DareState } from '@/types';
import Avatar from '@/components/Avatar';
import FitMedia from '@/components/media/FitMedia';
import ConfirmModal from '@/components/ConfirmModal';
import DareProofUploadModal from '@/components/DareProofUploadModal';
import DareRewardPaySheet from '@/components/dares/DareRewardPaySheet';
import AskMoreSheet from '@/components/dares/AskMoreSheet';
import SparkRing from '@/components/dares/SparkRing';
import CircleWatch from '@/components/brand/CircleWatch';
import { useAuthStore } from '@/store/auth';
import { useAcceptDare, useAnswerAsk, useCancelDare, useClaimDare, useDareRewardStep, useDeclineDare, useDeleteDareProof, useLeaveDare, useReviewDare } from '@/hooks/useDareMutations';
import { copyText } from '@/lib/circleInvite';
import { parseApiDate } from '@/lib/dareCountdown';
import {
  STATE_LABEL,
  activeDeadline,
  clockLeft,
  compactLeft,
  creatorFace,
  dareRole,
  dareState,
  firstName,
  nextStep,
  recipientFace,
  takenLine,
  rewardOwed,
  rewardLine,
  timeLeft,
  type DareFace,
  type DareRole,
} from '@/lib/dareView';
import { shareUrl } from '@/lib/siteUrl';

interface DareCardProps {
  /** On the Dares page: a short card with the watch at the side. */
  slim?: boolean;
  dare: Dare;
  /** Kept for older call sites; the card works out the viewer's side itself. */
  viewerContext?: 'for-you' | 'sent' | 'discover';
  /** The detail page shows the card without tapping through, plus the description. */
  variant?: 'feed' | 'detail';
}

const ACTIVE: DareState[] = ['awaiting_response', 'in_progress', 'awaiting_review', 'open'];

function ago(raw?: string | null): string {
  const at = parseApiDate(raw);
  if (!at) return '';
  const minutes = Math.max(0, Math.round((Date.now() - at.getTime()) / 60000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** ago(), worded for the middle of a sentence. */
const justNow = (raw: string) => (ago(raw) === 'now' ? 'just now' : /ago$/.test(ago(raw)) ? ago(raw) : `on ${ago(raw)}`);

function shortDate(raw?: string | null): string {
  const at = parseApiDate(raw);
  return at ? at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
}

/**
 * A dare, drawn like a Pact card so it clearly belongs to CirclePact: the same
 * rounded card, edge-to-edge media with dark gradients, the person on top and
 * the title in bold white at the bottom. What makes it a dare is the short
 * clock, the status and one clear next step, not a different palette.
 */
export default function DareCard({ dare, variant = 'feed', slim = false }: DareCardProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const role = dareRole(dare, user?.id);
  // A reported dare is gone from your lists, so its own page has nothing left to show.
  const onReported = () => {
    if (variant === 'detail') router.replace('/dares');
  };
  const state = dareState(dare);
  const next = nextStep(dare, role);
  const deadline = activeDeadline(dare);
  const creator = creatorFace(dare);
  const recipient = recipientFace(dare);

  // Re-render every 30s so the clock moves; the timestamps stay the server's.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const left = deadline ? timeLeft(deadline.target) : null;
  const ringLeft = clockLeft(dare);
  const ringTime = deadline ? compactLeft(deadline.target) : null;

  const [mediaFailed, setMediaFailed] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [confirmNotDone, setConfirmNotDone] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmCallOff, setConfirmCallOff] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmDeleteProof, setConfirmDeleteProof] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);

  const accept = useAcceptDare();
  const decline = useDeclineDare();
  const claim = useClaimDare();
  const review = useReviewDare();
  const rewardStep = useDareRewardStep();
  const cancel = useCancelDare();
  const leave = useLeaveDare();
  const deleteProof = useDeleteDareProof();
  const answerAsk = useAnswerAsk();

  // Who sits on top of the card: whoever the viewer is dealing with.
  // Someone's dare to everyone: it has no one person on it, just how many took it.
  const openDare = Boolean(dare.is_open);
  const face: DareFace = openDare ? creator : role === 'creator' ? recipient ?? { name: 'Someone' } : role === 'viewer' && recipient && state === 'completed' ? recipient : creator;
  const headerSub = openDare
    ? `${role === 'creator' ? 'Your dare to everyone' : 'Dares anyone'} · ${ago(dare.created_at)}`
    : role === 'creator'
      ? `Sent by you · ${ago(dare.created_at)}`
      : role === 'doer'
        ? `Dared you · ${ago(dare.created_at)}`
        : state === 'completed'
          ? `Dared by ${firstName(creator.name)} · ${shortDate(dare.completed_at)}`
          : `Dare · ${ago(dare.created_at)}`;

  // Up to 4 photos sent together; older proofs have just proof_url.
  const photos = (dare.proof_media ?? []).filter((m) => m.type === 'photo' && m.url).map((m) => m.url as string);
  const showMedia = Boolean(dare.proof_url) && !mediaFailed && (state === 'awaiting_review' || state === 'completed' || state === 'not_completed');
  const isVideo = dare.proof_type === 'video';
  const inactive = !ACTIVE.includes(state) && state !== 'completed';
  const involved = role !== 'viewer';
  const reward = involved && dare.reward_amount ? dare.reward_amount : null;
  const canNavigate = variant === 'feed';
  // The public page opens only for a dare its doer shared, never a CirclePact dare (audit CP-02).
  const shareable = Boolean(dare.shared_publicly) && !dare.is_official;
  const otherName = role === 'creator' ? firstName(recipient?.name ?? 'them') : firstName(creator.name);

  const open = () => canNavigate && router.push(`/dares/${dare.id}`);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const menuItems: { label: string; icon: React.ReactNode; onSelect: () => void; danger?: boolean }[] = [];
  if (role === 'creator' && state === 'awaiting_response') {
    menuItems.push({ label: 'Cancel dare', icon: <X className="size-4" aria-hidden="true" />, onSelect: () => setConfirmCancel(true), danger: true });
  }
  if (role === 'creator' && openDare && state === 'open') {
    menuItems.push({ label: 'Close to new people', icon: <X className="size-4" aria-hidden="true" />, onSelect: () => setConfirmCancel(true), danger: true });
  }
  if (openDare && state === 'open') {
    menuItems.push({
      label: 'Copy link',
      icon: <Link2 className="size-4" aria-hidden="true" />,
      onSelect: async () => {
        if (await copyText(shareUrl(`/dares/${dare.id}`))) toast.success('Link copied');
      },
    });
  }
  // Once they've said yes the creator can still call it off; nobody is failed.
  // With a reward on it, proof has to be reviewed first (the server enforces this too).
  if (role === 'creator' && (state === 'in_progress' || (state === 'awaiting_review' && !dare.reward_amount))) {
    menuItems.push({ label: 'Call off dare', icon: <X className="size-4" aria-hidden="true" />, onSelect: () => setConfirmCallOff(true), danger: true });
  }
  if (role === 'doer' && state === 'in_progress') {
    menuItems.push({ label: 'Leave dare', icon: <LogOut className="size-4" aria-hidden="true" />, onSelect: () => setConfirmLeave(true), danger: true });
  }
  if (role === 'doer' && dare.proof_url && (state === 'awaiting_review' || state === 'completed')) {
    menuItems.push({ label: 'Delete my proof', icon: <Trash2 className="size-4" aria-hidden="true" />, onSelect: () => setConfirmDeleteProof(true), danger: true });
  }
  if (shareable) {
    menuItems.push({
      label: 'Copy link',
      icon: <Link2 className="size-4" aria-hidden="true" />,
      onSelect: async () => {
        if (await copyText(shareUrl(`/dares/${dare.id}/public`))) toast.success('Link copied');
      },
    });
  }
  // Anyone but the sender can report; a CirclePact dare can be reported by anyone.
  if ((role !== 'creator' || dare.is_official) && !dare.reported_by_me) {
    menuItems.push({ label: 'Report dare', icon: <Flag className="size-4" aria-hidden="true" />, onSelect: () => setReportOpen(true) });
  }

  // An open dare that ran its time isn't "expired" when people took it.
  // Once someone says yes the card says who's in, not just that something is in progress.
  const saidYes = state === 'in_progress' && !openDare && involved;
  const statusWord = openDare && state !== 'open' ? 'Closed' : saidYes ? (role === 'creator' ? `${otherName}’s in` : 'You’re in') : STATE_LABEL[state];
  const statusPill = (
    <span
      className={`flex items-center gap-1 rounded-[9px] px-2.5 py-[3px] text-[11.5px] font-extrabold ${inactive ? 'text-white' : 'bg-[var(--dare)] text-[var(--ink)]'}`}
      style={inactive ? { backgroundColor: 'rgba(255,255,255,0.24)' } : undefined}
    >
      {state === 'completed' || saidYes ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : <Zap className="size-3" strokeWidth={2.6} aria-hidden="true" />}
      {statusWord}
    </span>
  );

  const caption = (
    <div className={`pointer-events-none absolute bottom-3.5 left-3.5 text-white ${slim && !showMedia && !inactive ? 'right-[104px]' : 'right-3.5'}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        {statusPill}
        {reward && (
          <span className="rounded-[9px] bg-[var(--ink)] px-2.5 py-[3px] text-[11.5px] font-extrabold text-[var(--dare)]">
            {state === 'completed' ? rewardLine(dare, role) ?? `₹${reward}` : role === 'creator' ? `You pay ₹${reward}` : `You earn ₹${reward}`}
          </span>
        )}
      </div>
      <h2
        className={`mt-2 text-balance font-extrabold ${showMedia ? 'line-clamp-3 text-[22px] leading-[1.05] tracking-[-0.015em]' : variant === 'detail' ? 'line-clamp-4 text-[30px] leading-[1.02] tracking-[-0.0175em]' : slim ? 'line-clamp-2 text-[19px] leading-[1.06] tracking-[-0.015em]' : 'line-clamp-4 text-[26px] leading-[1.03] tracking-[-0.0175em]'}`}
        style={{ color: '#fff', textShadow: '0 1px 8px rgba(0,0,0,0.45)' }}
      >
        {dare.title}
      </h2>
      {/* With no photo the watch above already shows the time, so it isn't repeated here. */}
      {left && (showMedia || inactive) && (
        <p className="mt-1 flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: 'rgba(255,255,255,0.85)' }}>
          {ringLeft != null ? (
            <MarkProgress value={ringLeft} size={14} color="#fff" track="rgba(255,255,255,0.3)" title={`${Math.round(ringLeft * 100)}% of the time left`} />
          ) : (
            <Clock className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          )}
          {left} to {deadline!.verb}
        </p>
      )}
    </div>
  );

  const identity = (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2.5 pl-3.5 pr-0.5 pt-2">
      <span className="inline-flex h-[34px] w-[34px] shrink-0 overflow-hidden rounded-full ring-2 ring-white/70">
        <Avatar name={face.name} avatarUrl={face.avatarUrl} size={34} />
      </span>
      <div className="min-w-0 flex-1 text-white" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.45)' }}>
        <div className="truncate text-[13px] font-bold">{face.name}</div>
        <div className="truncate text-[12px]" style={{ opacity: 0.92 }}>{headerSub}</div>
      </div>
      {menuItems.length > 0 && (
        <div className="pointer-events-auto relative" onClick={stop}>
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Dare options" aria-haspopup="dialog" className="flex size-11 items-center justify-center text-white">
            <MoreHorizontal className="size-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Dare options">
            <SheetTitle>{dare.title}</SheetTitle>
            {[menuItems.filter((item) => !item.danger), menuItems.filter((item) => item.danger)]
              .filter((group) => group.length > 0)
              .map((group) => (
                <SheetGroup key={group[0].label}>
                  {group.map((item) => (
                    <SettingsButton
                      key={item.label}
                      icon={item.icon}
                      title={item.label}
                      danger={item.danger}
                      onClick={() => {
                        setMenuOpen(false);
                        item.onSelect();
                      }}
                    />
                  ))}
                </SheetGroup>
              ))}
          </Sheet>
        </div>
      )}
    </div>
  );

  // Dare actions are yellow on ink; navy stays for pacts.
  // The main action carries the inner line, like every coloured shape (see .cp-inline).
  const primary = 'cp-inline [--cp-r:22px] [--cp-inline-gap:2.5px] [--cp-inline-w:1.25px] flex h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--ink)] px-4 text-[13px] font-extrabold text-[var(--dare)] transition active:scale-95 disabled:opacity-50';
  const secondary = 'flex h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--line)] px-4 text-[13px] font-extrabold text-[var(--ink)] transition active:scale-95 disabled:opacity-50';
  const note = 'min-w-0 flex-1 text-[12.5px] leading-[1.35] text-[var(--muted)]';

  let bar: React.ReactNode = null;
  if (next === 'respond') {
    // Ask for more: once, on a dare made for you alone, before you say yes.
    const ask = dare.ask ?? null;
    const canAsk = !ask && !dare.is_official && dare.audience === 'individual';
    const askLine = !ask
      ? null
      : ask.status === 'pending'
        ? `You asked for ₹${ask.amount}. Waiting on ${otherName}, or say yes now${reward ? ` at ₹${reward}` : ''}.`
        : ask.status === 'agreed'
          ? `${otherName} agreed to ₹${ask.amount}.`
          : ask.status === 'kept'
            ? reward
              ? `${otherName} kept it at ₹${reward}.`
              : `${otherName} kept it without a reward.`
            : null;
    bar = (
      <div className="w-full">
        {askLine && <p className="mb-2 text-[12.5px] font-semibold text-[var(--muted)]">{askLine}</p>}
        <div className="grid w-full grid-cols-2 gap-2">
          <button type="button" className={secondary} disabled={decline.isPending || accept.isPending} onClick={() => decline.mutate(dare.id)}>
            Decline
          </button>
          <button type="button" className={primary} disabled={accept.isPending || decline.isPending} onClick={() => accept.mutate(dare.id)}>
            <Zap className="size-4" strokeWidth={2.4} aria-hidden="true" />
            {accept.isPending ? 'Accepting…' : reward ? `Accept for ₹${reward}` : 'Accept dare'}
          </button>
        </div>
        {canAsk && (
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            className="mt-1.5 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-extrabold text-[var(--ink)] transition active:scale-95"
          >
            <IndianRupee className="size-4" strokeWidth={2.4} aria-hidden="true" />
            Ask for more
          </button>
        )}
      </div>
    );
  } else if (next === 'answer_ask' && dare.ask) {
    const ask = dare.ask;
    bar = (
      <div className="w-full">
        <p className="mb-2 text-[12.5px] leading-[1.4] text-[var(--ink)]">
          <span className="font-extrabold">{otherName} asks ₹{ask.amount}</span>
          <span className="text-[var(--muted)]">{reward ? ` · you offered ₹${reward}` : ' · no reward on it yet'}</span>
          {ask.note && <span className="mt-0.5 block text-[var(--muted)]">“{ask.note}”</span>}
        </p>
        <div className="grid w-full grid-cols-2 gap-2">
          <button type="button" className={secondary} disabled={answerAsk.isPending} onClick={() => answerAsk.mutate({ dareId: dare.id, agree: false })}>
            {reward ? `Keep ₹${reward}` : 'Keep it free'}
          </button>
          <button type="button" className={primary} disabled={answerAsk.isPending} onClick={() => answerAsk.mutate({ dareId: dare.id, agree: true })}>
            <Check className="size-4" strokeWidth={2.6} aria-hidden="true" />
            Agree to ₹{ask.amount}
          </button>
        </div>
        <button type="button" onClick={() => setConfirmCancel(true)} className="mt-1.5 flex h-11 w-full items-center justify-center text-[13px] font-bold text-[#B3261E]">
          Call it off
        </button>
      </div>
    );
  } else if (next === 'post_proof') {
    bar = (
      <>
        <p className={note}>{dare.verification_method === 'video' ? 'Video' : 'Photo'} proof goes straight to {otherName}</p>
        <button type="button" className={primary} onClick={() => setProofOpen(true)}>
          <Camera className="size-4" strokeWidth={2.2} aria-hidden="true" />
          Post proof
        </button>
      </>
    );
  } else if (next === 'review') {
    bar = (
      <div className="grid w-full grid-cols-2 gap-2">
        <button type="button" className={secondary} disabled={review.isPending} onClick={() => setConfirmNotDone(true)}>
          Not done
        </button>
        <button type="button" className={primary} disabled={review.isPending} onClick={() => review.mutate({ dareId: dare.id, done: true })}>
          <Check className="size-4" strokeWidth={2.6} aria-hidden="true" />
          Mark done
        </button>
      </div>
    );
  } else if (next === 'pay') {
    bar = (
      <>
        <p className={note}>{dare.reward?.status === 'not_received' ? `${otherName} hasn't received it yet` : `${otherName} did it. Time to pay.`}</p>
        <button type="button" className={primary} onClick={() => setPayOpen(true)}>
          Pay {otherName} ₹{dare.reward_amount}
        </button>
      </>
    );
  } else if (next === 'confirm_reward') {
    bar = (
      <div className="w-full">
        <p className="mb-2 text-[12.5px] text-[var(--muted)]">{otherName} says they paid ₹{dare.reward_amount}. Did it arrive?</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={secondary} disabled={rewardStep.isPending} onClick={() => rewardStep.mutate({ dareId: dare.id, step: 'not-received' })}>
            Not yet
          </button>
          <button type="button" className={primary} disabled={rewardStep.isPending} onClick={() => rewardStep.mutate({ dareId: dare.id, step: 'received' })}>
            Got it
          </button>
        </div>
      </div>
    );
  } else if (next === 'add_upi') {
    bar = (
      <>
        <p className={note}>Add your UPI ID so {otherName} can pay you ₹{dare.reward_amount}</p>
        <button type="button" className={primary} onClick={() => router.push('/profile/tips')}>
          Add UPI ID
        </button>
      </>
    );
  } else if (next === 'claim') {
    bar = (
      <>
        <p className={note}>{takenLine(dare)}</p>
        <button
          type="button"
          className={primary}
          disabled={claim.isPending}
          onClick={() => claim.mutate(dare.id)}
        >
          <Zap className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {claim.isPending ? 'Taking…' : 'Take the dare'}
        </button>
      </>
    );
  } else if (next === 'see_mine') {
    bar = (
      <>
        <p className={note}>You took this one</p>
        <button type="button" className={primary} onClick={() => router.push(`/dares/${dare.my_dare_id}`)}>
          See your dare
        </button>
      </>
    );
  } else if (openDare) {
    bar = <p className={note}>{takenLine(dare)}{state === 'open' && (dare.recipient_count ?? 0) > 0 ? '. Each one is on your Dares page.' : ''}</p>;
  } else {
    bar = <p className={note}>{quietLine(dare, state, role, otherName, left)}</p>;
  }

  return (
    <>
      <article
        onClick={open}
        onKeyDown={(e) => {
          if (canNavigate && e.key === 'Enter' && e.target === e.currentTarget) open();
        }}
        role={canNavigate ? 'link' : undefined}
        tabIndex={canNavigate ? 0 : undefined}
        aria-label={canNavigate ? `${dare.title}, ${statusWord}` : undefined}
        className={`pact-card relative mx-1.5 overflow-visible rounded-[22px] sm:mx-0 ${canNavigate ? 'cursor-pointer' : ''}`}
      >
        {/* The dark top (or the proof photo) carries the inner line, open where it meets the actions. */}
        <div className="cp-inline-top relative w-full overflow-hidden rounded-t-[22px]" style={{ ['--cp-r' as string]: '22px' }}>
          {showMedia ? (
            // On the Dares page the whole card shows at a glance: its buttons keep their row, the proof takes the rest.
            <div className="relative aspect-[4/5] w-full bg-[var(--ink)]" style={slim ? { maxHeight: 'calc(var(--cp-card-max) - 60px)', minHeight: '60vw' } : undefined}>
              {isVideo ? (
                <FitMedia src={dare.proof_url as string} video room={PROOF_ROOM} uprightFills={slim} />
              ) : photos.length > 1 ? (
                <ProofPhotos urls={photos} title={dare.title} onFail={() => setMediaFailed(true)} />
              ) : (
                <FitMedia src={dare.proof_url as string} alt={`Proof for ${dare.title}`} room={PROOF_ROOM} onError={() => setMediaFailed(true)} />
              )}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/75 to-transparent" />
            </div>
          ) : (
            // No photo yet: a dark tile the size of a Pact card. A clock ring with
            // lightning turning around it carries the time; the title sits big
            // underneath. Dares that ended without success go grey and calm.
            <div
              className={`relative w-full ${slim ? 'h-[158px]' : inactive ? 'aspect-[16/10]' : 'aspect-[4/5] max-[359px]:min-h-[480px]'}`}
              style={{
                // One solid colour (21 Dec 2026): ink while it's live, a calm grey once it's over.
                background: inactive ? '#2A2B31' : 'var(--ink)',
              }}
            >
              {!inactive && (ringTime || state === 'completed') && (
                // On the Dares page the watch sits at the side, so the card is a third of the height.
                <div className={`pointer-events-none absolute flex flex-col items-center text-white ${slim ? 'bottom-3 right-3.5' : 'left-1/2 top-[64px] -translate-x-1/2'}`}>
                  <CircleWatch
                    size={slim ? 68 : variant === 'detail' ? 150 : 136}
                    elapsed={ringLeft != null ? 1 - ringLeft : 0}
                    endsAt={deadline ? parseApiDate(deadline.target)?.getTime() ?? null : null}
                    state={state === 'completed' ? 'done' : 'running'}
                    title={left ? `${left} left to ${deadline?.verb === 'respond' ? 'answer' : 'finish'}` : undefined}
                  />
                  {ringTime && left && (
                    <span className={`flex flex-col items-center ${slim ? 'mt-1' : 'mt-2.5'}`} style={{ textShadow: '0 1px 6px rgba(0,0,0,0.4)' }}>
                      <span className={`${slim ? 'text-[13.5px]' : 'text-[25px]'} font-extrabold leading-none tracking-[-0.015em] tabular-nums`}>{left}</span>
                      <span className={slim ? 'sr-only' : 'mt-1 text-[12.5px] font-bold opacity-80'}>{deadline?.verb === 'respond' ? (state === 'open' ? 'left to take it' : 'left to answer') : 'left to finish'}</span>
                    </span>
                  )}
                </div>
              )}
              {!inactive && !ringTime && state !== 'completed' && (
                <div className={`pointer-events-none absolute ${slim ? 'bottom-3 right-3.5' : 'left-1/2 top-[76px] -translate-x-1/2'}`}>
                  <SparkRing size={slim ? 84 : 184} left={ringLeft} tone="dark" duration="34s">
                    <Zap className="size-9" strokeWidth={2.2} fill="#FFD84D" color="#FFD84D" />
                  </SparkRing>
                </div>
              )}
              {inactive && <Zap className="pointer-events-none absolute -right-3 top-10 size-36 text-white/[0.06]" strokeWidth={1.4} aria-hidden="true" />}
            </div>
          )}
          {identity}
          {caption}
        </div>

        {variant === 'detail' && (dare.description || dare.proof_caption) && (
          <div className="space-y-2 px-4 pt-3 text-[13px] leading-[1.45] text-[var(--ink)]">
            {dare.description && <p className="whitespace-pre-wrap">{dare.description}</p>}
            {dare.proof_caption && (
              <p className="text-[var(--muted)]">
                <span className="font-semibold text-[var(--ink)]">{recipient ? firstName(recipient.name) : 'They'}:</span> {dare.proof_caption}
              </p>
            )}
          </div>
        )}

        <div className={`flex items-center gap-3 px-3.5 ${slim ? 'min-h-[52px] py-1' : 'min-h-[60px] py-2.5'}`} onClick={stop}>
          {bar}
        </div>
      </article>

      {/* Sheets and dialogs sit outside the card so taps inside them never open the dare. */}
      {role === 'doer' && state === 'awaiting_response' && (
        <div onClick={stop}>
          <AskMoreSheet isOpen={askOpen} onClose={() => setAskOpen(false)} dareId={dare.id} current={Number(dare.reward_amount ?? 0)} creatorName={otherName} />
        </div>
      )}
      {role === 'doer' && state === 'in_progress' && (
        <div onClick={stop}>
          <DareProofUploadModal isOpen={proofOpen} onClose={() => setProofOpen(false)} dareId={dare.id} dareTitle={dare.title} toName={creator.name} method={dare.verification_method} />
        </div>
      )}
      {role === 'creator' && (
        <DareRewardPaySheet dareId={dare.id} payeeName={recipient ? firstName(recipient.name) : 'them'} open={payOpen} onClose={() => setPayOpen(false)} />
      )}
      <ConfirmModal
        isOpen={confirmNotDone}
        onClose={() => setConfirmNotDone(false)}
        onConfirm={async () => {
          await review.mutateAsync({ dareId: dare.id, done: false });
          setConfirmNotDone(false);
        }}
        title="Mark as not done?"
        description={`${otherName} will be told, and this can't be changed.${reward ? ` No reward is paid.` : ''}`}
        confirmLabel="Not done"
        destructive
        loading={review.isPending}
      />
      <ConfirmModal
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={async () => {
          await cancel.mutateAsync(dare.id);
          setConfirmCancel(false);
        }}
        title={openDare ? 'Close it to new people?' : 'Cancel this dare?'}
        description={openDare ? 'Nobody else can take it. Anyone already doing it carries on.' : `${otherName} won't be able to accept it.`}
        confirmLabel={openDare ? 'Close it' : 'Cancel dare'}
        cancelLabel="Keep it"
        destructive
        loading={cancel.isPending}
      />
      <ConfirmModal
        isOpen={confirmCallOff}
        onClose={() => setConfirmCallOff(false)}
        onConfirm={async () => {
          await cancel.mutateAsync(dare.id);
          setConfirmCallOff(false);
        }}
        title="Call off this dare?"
        description={`${otherName} will be told. It won't count as a fail for them${dare.proof_url ? ', and their proof stays theirs' : ''}.`}
        confirmLabel="Call off"
        cancelLabel="Keep it going"
        destructive
        loading={cancel.isPending}
      />
      <ConfirmModal
        isOpen={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={async () => {
          await leave.mutateAsync(dare.id);
          setConfirmLeave(false);
        }}
        title="Leave this dare?"
        description={`It won't show as a fail. ${otherName} will see that you stepped out.`}
        confirmLabel="Leave dare"
        cancelLabel="Stay in"
        destructive
        loading={leave.isPending}
      />
      <ConfirmModal
        isOpen={confirmDeleteProof}
        onClose={() => setConfirmDeleteProof(false)}
        onConfirm={async () => {
          await deleteProof.mutateAsync(dare.id);
          setConfirmDeleteProof(false);
        }}
        title="Delete your proof?"
        description={
          state === 'completed'
            ? 'It is removed everywhere, including shared links. The dare stays marked done.'
            : "It is removed right away. You'll be back to posting proof before the time runs out."
        }
        confirmLabel="Delete proof"
        cancelLabel="Keep it"
        destructive
        loading={deleteProof.isPending}
      />
      {reportOpen && <ReportDareSheet dareId={dare.id} onClose={() => setReportOpen(false)} onDone={onReported} />}
    </>
  );
}

/** The one line shown when there's nothing for the viewer to tap. */
function quietLine(dare: Dare, state: DareState, role: DareRole, other: string, left: string | null): string {
  switch (state) {
    case 'awaiting_response':
      return role === 'creator' ? `Waiting for ${other} to respond${left ? ` · ${left} left` : ''}` : 'Waiting for a response';
    case 'in_progress':
      if (role !== 'creator') return 'In progress';
      return dare.accepted_at ? `${other} said yes ${justNow(dare.accepted_at)}. We'll tell you when the proof is in.` : `${other} is on it${left ? ` · ${left} left` : ''}`;
    case 'awaiting_review':
      return role === 'doer' ? `Proof sent. Waiting for ${other} to check it.` : 'Proof submitted';
    case 'completed': {
      const when = shortDate(dare.completed_at);
      if (role === 'viewer') return `Completed${when ? ` · ${when}` : ''}`;
      if (rewardOwed(dare)) {
        if (dare.reward?.status === 'sent') return role === 'creator' ? `Waiting for ${other} to confirm ₹${dare.reward_amount} arrived` : `Completed${when ? ` · ${when}` : ''}`;
        if (role === 'creator' && !dare.payee_upi_ready) return `Waiting for ${other} to add a UPI ID`;
        if (role === 'doer') return `Completed. ${other} will pay you ₹${dare.reward_amount} over UPI.`;
        return `Completed${when ? ` · ${when}` : ''}`;
      }
      return dare.reward_amount && dare.reward?.status === 'received' ? `Completed · ₹${dare.reward_amount} paid` : `Completed${when ? ` · ${when}` : ''}`;
    }
    case 'not_completed':
      return dare.proof_url ? 'Marked not done' : "Time ran out before proof came in";
    case 'declined':
      return role === 'creator' ? `${other} passed on this one` : 'You passed on this one';
    case 'expired':
      return 'Nobody answered in time';
    case 'cancelled':
      return role === 'doer' ? `${other} called it off. It doesn't count against you.` : 'Cancelled';
    default:
      return STATE_LABEL[state];
  }
}

/** Who sent it is written across the top of the proof: a tall one shown whole starts under that. */
const PROOF_ROOM = { top: 60 };

/** Several proof photos: swipe through them, with "2 / 4" in the corner. */
function ProofPhotos({ urls, title, onFail }: { urls: string[]; title: string; onFail: () => void }) {
  const [index, setIndex] = useState(0);
  return (
    <>
      <div
        className="scrollbar-hide absolute inset-0 flex snap-x snap-mandatory overflow-x-auto"
        style={{ overscrollBehaviorX: 'contain' }}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {urls.map((url, i) => (
          <FitMedia key={url} src={url} alt={`Proof ${i + 1} of ${urls.length} for ${title}`} room={PROOF_ROOM} onError={i === 0 ? onFail : undefined} className="relative h-full w-full shrink-0 snap-center" />
        ))}
      </div>
      <span className="pointer-events-none absolute right-3 top-[60px] z-[1] rounded-full bg-black/55 px-2 py-0.5 text-[11.5px] font-bold text-white tabular-nums">
        {index + 1} / {urls.length}
      </span>
    </>
  );
}
