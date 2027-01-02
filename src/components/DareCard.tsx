'use client';

import ProfileLink from '@/components/ProfileLink';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, Flag, IndianRupee, Link2, LogOut, MoreHorizontal, PartyPopper, Trash2, X, Zap } from 'lucide-react';
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet';
import { SettingsButton } from '@/components/profile/SettingsGroup';
import ReportDareSheet from '@/components/dares/ReportDareSheet';
import toast from 'react-hot-toast';
import type { Dare, DareState } from '@/types';
import Avatar from '@/components/Avatar';
import ProofMedia from '@/components/dares/ProofMedia';
import DareTalkLine from '@/components/dares/DareTalkLine';
import ConfirmModal from '@/components/ConfirmModal';
import DareProofUploadModal from '@/components/DareProofUploadModal';
import DareRewardPaySheet from '@/components/dares/DareRewardPaySheet';
import NotDoneSheet from '@/components/dares/NotDoneSheet';
import PaidAnotherWaySheet from '@/components/dares/PaidAnotherWaySheet';
import SecondLookSheet from '@/components/dares/SecondLookSheet';
import AskMoreSheet from '@/components/dares/AskMoreSheet';
import CircleWatch from '@/components/brand/CircleWatch';
import { useAuthStore } from '@/store/auth';
import { useAcceptDare, useAnswerAsk, useAskForUpi, useCancelDare, useCheerDares, useClaimDare, useDareRewardStep, useDeclineDare, useDeleteDareProof, useLeaveDare, useReviewDare } from '@/hooks/useDareMutations';
import { copyText } from '@/lib/circleInvite';
import { parseApiDate } from '@/lib/dareCountdown';
import {
  STATE_LABEL,
  activeDeadline,
  canCheer,
  clockLeft,
  compactLeft,
  creatorFace,
  dareRole,
  dareState,
  firstName,
  nextStep,
  optedOutUnpaid,
  paidUnconfirmed,
  payBy,
  proofAsk,
  recipientFace,
  takenLine,
  rewardOwed,
  rewardLine,
  timeLeft,
  UNPAID_POINTS,
  waitingForUpi,
  type DareFace,
  type DareRole,
} from '@/lib/dareView';
import { daredCircle } from '@/lib/circleDares';
import { ago } from '@/lib/dareTime';
import { shareUrl } from '@/lib/siteUrl';
import { showUpiRef } from '@/lib/upi';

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
  // False between the tap and the server saving "done": the pay sheet is already up by then.
  const [payReady, setPayReady] = useState(true);
  const [paidOpen, setPaidOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [notDone, setNotDone] = useState<'pick' | 'opt-out' | null>(null);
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
  const askForUpi = useAskForUpi();
  const cancel = useCancelDare();
  const leave = useLeaveDare();
  const deleteProof = useDeleteDareProof();
  const answerAsk = useAnswerAsk();
  const cheer = useCheerDares();

  // Who sits on top of the card: whoever the viewer is dealing with.
  // Someone's dare to everyone: it has no one person on it, just how many took it.
  const openDare = Boolean(dare.is_open);
  const face: DareFace = openDare ? creator : role === 'creator' ? recipient ?? { name: 'Someone' } : role === 'viewer' && recipient && state === 'completed' ? recipient : creator;
  // Sent to a whole circle: say so, or it reads as a dare to this one person.
  const circle = daredCircle(dare);
  const headerSub = openDare
    ? `${role === 'creator' ? 'Your dare to everyone' : 'Dares anyone'} · ${ago(dare.created_at)}`
    : role === 'creator'
      ? `${circle ? `You dared ${circle}` : 'Sent by you'} · ${ago(dare.created_at)}`
      : role === 'doer'
        ? `Dared ${circle ?? 'you'} · ${ago(dare.created_at)}`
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

  // One tap: done is saved, and the pay sheet opens. Whether they then pay or not, it stays done.
  const markDone = async () => {
    const pay = Boolean(reward) && Boolean(dare.payee_upi_ready);
    if (pay) {
      setPayReady(false);
      setPayOpen(true);
    }
    try {
      await review.mutateAsync({ dareId: dare.id, done: true });
      setPayReady(true);
      if (reward && !pay) toast(`We'll tell you when ${otherName} adds a UPI ID, so you can pay ₹${reward}.`);
    } catch {
      setPayOpen(false); // useReviewDare puts the card back and says why
      setPayReady(true);
    }
  };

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
  // Once proof was posted it's opting out instead, which costs Circle Score points (the server enforces this too).
  if (role === 'creator' && state === 'in_progress' && dare.asked_again) {
    menuItems.push({ label: 'Opt out', icon: <LogOut className="size-4" aria-hidden="true" />, onSelect: () => setNotDone('opt-out'), danger: true });
  } else if (role === 'creator' && state === 'in_progress') {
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
  const statusWord = openDare && state !== 'open' ? 'Closed' : saidYes ? (role === 'creator' ? `${otherName}’s in` : 'You’re in') : dare.opted_out ? 'Opted out' : STATE_LABEL[state];
  const detail = variant === 'detail';
  // The clock stands beside the title while time runs and there is no proof to show.
  const showWatch = !inactive && !showMedia && (Boolean(ringTime) || state === 'completed');

  // Under the identity (or the proof): what the dare is, what it's worth, where it stands.
  const caption = (
    <div className={`flex items-center gap-3 px-3.5 ${showMedia ? 'pt-2.5' : 'pt-1'}`}>
      <div className="min-w-0 flex-1">
        <h2 className={`text-balance break-words font-semibold text-[var(--ink)] ${detail ? 'text-[22px] leading-[1.2] tracking-[-0.01em]' : 'line-clamp-2 text-[16.5px] leading-[1.25] tracking-[-0.005em]'}`}>{dare.title}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] leading-[17px] text-[var(--muted)]">
          <span className={`flex items-center gap-1 ${inactive ? '' : 'font-semibold text-[var(--navy)]'}`}>
            {(state === 'completed' || saidYes) && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
            {statusWord}
          </span>
          {left && (
            <span>
              · {left} to {deadline!.verb}
            </span>
          )}
          {reward ? (
            <span>
              · {state === 'completed' || dare.opted_out ? rewardLine(dare, role) ?? `₹${reward}` : state === 'not_completed' ? `₹${reward} not paid` : role === 'creator' ? `You pay ₹${reward}` : `You earn ₹${reward}`}
            </span>
          ) : null}
        </p>
      </div>
      {showWatch && (
        <CircleWatch
          size={detail ? 84 : 56}
          elapsed={ringLeft != null ? 1 - ringLeft : 0}
          endsAt={deadline ? parseApiDate(deadline.target)?.getTime() ?? null : null}
          state={state === 'completed' ? 'done' : 'running'}
          title={left ? `${left} left to ${deadline?.verb === 'respond' ? 'answer' : 'finish'}` : undefined}
        />
      )}
    </div>
  );

  const identity = (
    <div className="flex min-h-[50px] items-center gap-2.5 pl-3.5 pr-0.5">
      <div className="flex min-w-0 flex-1">
        <ProfileLink username={face.username} className="flex min-w-0 items-center gap-2.5 text-[var(--ink)]">
          <span className="inline-flex h-[34px] w-[34px] shrink-0 rounded-full">
            <Avatar name={face.name} avatarUrl={face.avatarUrl} onFire={face.onFire} size={34} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold leading-[17px]">{face.name}</span>
            <span className="block truncate text-[12px] leading-[16px] text-[var(--muted)]">{headerSub}</span>
          </span>
        </ProfileLink>
      </div>
      {menuItems.length > 0 && (
        <div className="relative" onClick={stop}>
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Dare options" aria-haspopup="dialog" className="flex size-11 items-center justify-center text-[var(--muted)]">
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

  const primary = 'flex h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--navy)] px-4 text-[13px] font-semibold text-white transition active:scale-95 disabled:opacity-50';
  const secondary = 'flex h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--edge-btn)] px-4 text-[13px] font-semibold text-[var(--ink)] transition active:scale-95 disabled:opacity-50';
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
        <p className={note}>{dare.asked_again ? `${otherName} asked for new proof. ` : ''}{proofAsk(dare) === 'video' ? 'Video' : proofAsk(dare) === 'photo' ? 'Photo' : 'Photo or video'} proof goes {dare.proofs_shared ? `to ${otherName} and the others who post` : `straight to ${otherName}`}</p>
        <button type="button" className={primary} onClick={() => setProofOpen(true)}>
          <Camera className="size-4" strokeWidth={2.2} aria-hidden="true" />
          Post proof
        </button>
      </>
    );
  } else if (next === 'review') {
    // Stacked: "Mark done and pay ₹500" and "Not done or opt out" don't fit side by side on a small phone.
    bar = (
      <div className="w-full pb-0.5">
        {dare.second_look_at && (
          <p className="mb-2.5 text-[12.5px] leading-[1.4] text-[var(--ink)]">
            <span className="font-extrabold">{otherName} says they did it</span>
            <span className="text-[var(--muted)]"> · take a second look</span>
            {dare.second_look_note && <span className="mt-0.5 block break-words text-[var(--muted)]">“{dare.second_look_note}”</span>}
          </p>
        )}
        <button type="button" className={`${primary} w-full`} disabled={review.isPending} onClick={() => void markDone()}>
          <Check className="size-4" strokeWidth={2.6} aria-hidden="true" />
          {!reward ? 'Mark done' : dare.payee_upi_ready ? `Mark done and pay ₹${reward}` : `Mark done, pay ₹${reward} later`}
        </button>
        <button type="button" className="flex h-11 w-full items-center justify-center text-[13px] font-semibold text-[var(--muted)] transition active:scale-95 disabled:opacity-50" disabled={review.isPending} onClick={() => setNotDone('pick')}>
          {dare.second_look_at ? 'Still not done or opt out' : 'Not done or opt out'}
        </button>
      </div>
    );
  } else if (next === 'second_look') {
    bar = (
      <>
        <p className={note}>{otherName} marked it not done. Did you do it?</p>
        <button type="button" className={`${primary} shrink-0`} onClick={() => setLookOpen(true)}>
          I did do it
        </button>
      </>
    );
  } else if (next === 'pay') {
    const by = payBy(dare);
    const late = Boolean(dare.reward_due_at) && !by;
    bar = (
      <>
        <p className={note}>
          {dare.reward?.status === 'not_received'
            ? `${otherName} hasn't received it yet`
            : late
              ? `Not paid yet. It's taking ${UNPAID_POINTS} points off your Circle Score.`
              : by
                ? `Pay by ${by} to keep your Circle Score`
                : `${otherName} did it. Time to pay.`}
        </p>
        <button type="button" className={`${primary} shrink-0`} onClick={() => setPayOpen(true)}>
          Pay {otherName} ₹{dare.reward_amount}
        </button>
      </>
    );
  } else if (waitingForUpi(dare, role)) {
    // It's done and you owe them, but there's nowhere to send it yet. Never a dead end.
    bar = (
      <div className="w-full pb-0.5">
        <p className="mb-2 text-[12.5px] leading-[1.4] text-[var(--muted)]">
          {dare.reward?.status === 'not_received' ? `${otherName} hasn't received it yet, and has no UPI ID here.` : `${otherName} has no UPI ID here yet, so you can't pay from CirclePact.`}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={`${secondary} !px-2`} onClick={() => setPaidOpen(true)}>
            Paid another way
          </button>
          <button type="button" className={`${primary} !px-2`} disabled={askForUpi.isPending || askForUpi.isSuccess} onClick={() => askForUpi.mutate(dare.id)}>
            <span className="truncate">{askForUpi.isPending ? 'Sending…' : askForUpi.isSuccess ? 'Reminded' : `Remind ${otherName}`}</span>
          </button>
        </div>
      </div>
    );
  } else if (role === 'creator' && optedOutUnpaid(dare) && dare.reward?.status !== 'sent') {
    bar = (
      <>
        <p className={note}>{dare.payee_upi_ready ? `Pay and you get your ${UNPAID_POINTS} points back` : `You opted out. ${otherName} has no UPI ID yet.`}</p>
        {dare.payee_upi_ready && (
          <button type="button" className={`${secondary} shrink-0`} onClick={() => setPayOpen(true)}>
            Pay {otherName} ₹{dare.reward_amount}
          </button>
        )}
      </>
    );
  } else if (next === 'confirm_reward' || (role === 'doer' && paidUnconfirmed(dare))) {
    // After a week it stops being your move, but the answer still counts.
    bar = (
      <div className="w-full">
        <p className="mb-2 text-[12.5px] text-[var(--muted)]">{otherName} says they paid ₹{dare.reward_amount}. Did it arrive?
          {dare.reward?.upi_ref && <span className="mt-0.5 block">UPI reference <b className="font-semibold tabular-nums text-[var(--ink)]">{showUpiRef(dare.reward.upi_ref)}</b></span>}
        </p>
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
  } else if (canCheer(dare, role)) {
    bar = (
      <>
        <p className={note}>{quietLine(dare, state, role, otherName, left)}</p>
        <button type="button" className={`${primary} shrink-0`} disabled={cheer.isPending} onClick={() => cheer.mutate([dare])}>
          <PartyPopper className="size-4" strokeWidth={2.2} aria-hidden="true" />
          {cheer.isPending ? 'Sending…' : dare.cheer?.count ? 'Cheer again' : 'Cheer'}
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
        className={`pact-card relative mx-1.5 overflow-visible rounded-[22px] bg-white sm:mx-0 ${canNavigate ? 'cursor-pointer' : ''}`}
      >
        {identity}
        {showMedia && (
          // The whole proof, edge to edge, in its own shape: nothing cut off, nothing behind it.
          <ProofMedia urls={photos.length > 0 && !isVideo ? photos : [dare.proof_url as string]} video={isVideo} title={dare.title} onFail={() => setMediaFailed(true)} />
        )}
        {caption}

        {role === 'doer' && state === 'in_progress' && dare.cheer && (
          <p className="mx-3.5 mt-2.5 flex items-center gap-2 rounded-[14px] bg-[var(--dare)] px-3 py-2 text-[13px] font-semibold leading-[1.4] text-[var(--ink)]">
            <PartyPopper className="size-4 shrink-0 text-[var(--navy)]" strokeWidth={2.2} aria-hidden="true" />
            {otherName} is cheering you on
          </p>
        )}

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
        {/* On the dare's own page the messages are right under the card. */}
        {!detail && involved && <DareTalkLine dare={dare} name={otherName} />}
      </article>

      {/* Sheets and dialogs sit outside the card so taps inside them never open the dare. */}
      {role === 'doer' && state === 'awaiting_response' && (
        <div onClick={stop}>
          <AskMoreSheet isOpen={askOpen} onClose={() => setAskOpen(false)} dareId={dare.id} current={Number(dare.reward_amount ?? 0)} creatorName={otherName} />
        </div>
      )}
      {role === 'doer' && state === 'in_progress' && (
        <div onClick={stop}>
          <DareProofUploadModal isOpen={proofOpen} onClose={() => setProofOpen(false)} dareId={dare.id} dareTitle={dare.title} toName={creator.name} method={proofAsk(dare)} seenByOthers={Boolean(dare.proofs_shared)} />
        </div>
      )}
      {role === 'creator' && (
        <DareRewardPaySheet dareId={dare.id} payeeName={recipient ? firstName(recipient.name) : 'them'} amount={dare.reward_amount} ready={payReady} open={payOpen} onClose={() => setPayOpen(false)} />
      )}
      {role === 'creator' && reward && (
        <PaidAnotherWaySheet dareId={dare.id} payeeName={otherName} amount={reward} open={paidOpen} onClose={() => setPaidOpen(false)} />
      )}
      {role === 'doer' && (dare.can_ask_second_look || lookOpen) && (
        <SecondLookSheet dareId={dare.id} senderName={otherName} reward={reward} open={lookOpen} onClose={() => setLookOpen(false)} />
      )}
      {role === 'creator' && (
        <NotDoneSheet
          dareId={dare.id}
          doerName={otherName}
          reward={reward}
          canPay={Boolean(dare.payee_upi_ready)}
          secondLook={Boolean(dare.second_look_at)}
          askedAgain={Boolean(dare.asked_again)}
          startAt={notDone ?? 'pick'}
          open={notDone !== null}
          onClose={() => setNotDone(null)}
          onPay={
            state === 'awaiting_review'
              ? () => {
                  setNotDone(null);
                  void markDone();
                }
              : undefined
          }
        />
      )}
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
        description={`${otherName} will be told. It won't count as a fail for them.`}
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
            : `It is removed right away. You'll be back to posting proof before the time runs out.${dare.proofs_shared ? " The others' photos close until you post again." : ''}`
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
      return role === 'creator' ? `Waiting for ${other} to respond` : 'Waiting for a response';
    case 'in_progress':
      if (role !== 'creator') return 'In progress';
      if (dare.asked_again) return `You asked ${other} for new proof${left ? ` · ${left} left` : ''}`;
      return dare.accepted_at ? `${other} said yes ${justNow(dare.accepted_at)}. We'll tell you when the proof is in.` : `${other} is on it${left ? ` · ${left} left` : ''}`;
    case 'awaiting_review':
      if (role === 'doer' && dare.second_look_at) return `You asked ${other} to look again. We'll tell you what they say.`;
      return role === 'doer' ? `Proof sent. Waiting for ${other} to check it.` : 'Proof submitted';
    case 'completed': {
      const when = shortDate(dare.completed_at);
      if (role === 'viewer') return `Completed${when ? ` · ${when}` : ''}`;
      if (rewardOwed(dare)) {
        if (paidUnconfirmed(dare) && role === 'creator') return `You said you paid. ${other} hasn't confirmed it arrived.`;
        if (dare.reward?.status === 'sent') return role === 'creator' ? `Waiting for ${other} to confirm ₹${dare.reward_amount} arrived` : `Completed${when ? ` · ${when}` : ''}`;
        if (role === 'doer') return `Completed. ${other} will pay you ₹${dare.reward_amount} over UPI.`;
        return `Completed${when ? ` · ${when}` : ''}`;
      }
      return dare.reward_amount && dare.reward?.status === 'received' ? `Completed · ₹${dare.reward_amount} paid` : `Completed${when ? ` · ${when}` : ''}`;
    }
    case 'not_completed':
      if (dare.second_look_at && dare.proof_url) return role === 'creator' ? 'You looked again and kept it as not done' : `${other} looked again and kept it as not done`;
      return dare.proof_url ? 'Marked not done' : "Time ran out before proof came in";
    case 'declined':
      return role === 'creator' ? `${other} passed on this one` : 'You passed on this one';
    case 'expired':
      return 'Nobody answered in time';
    case 'cancelled':
      if (dare.opted_out) {
        if (role !== 'doer') return paidUnconfirmed(dare) ? `You said you paid. ${other} hasn't confirmed it arrived.` : dare.reward?.status === 'sent' ? `Waiting for ${other} to confirm ₹${dare.reward_amount} arrived` : dare.reward?.status === 'received' ? 'You opted out, then paid' : 'You opted out';
        return dare.reward?.status === 'received' ? `${other} opted out, then paid you ₹${dare.reward_amount}` : `${other} opted out. It doesn't count against you.`;
      }
      return role === 'doer' ? `${other} called it off. It doesn't count against you.` : 'Cancelled';
    default:
      return STATE_LABEL[state];
  }
}
