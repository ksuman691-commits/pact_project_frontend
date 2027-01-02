'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronRight, MoreHorizontal, PartyPopper, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import CircleWatch from '@/components/brand/CircleWatch';
import ConfirmModal from '@/components/ConfirmModal';
import { SettingsButton } from '@/components/profile/SettingsGroup';
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet';
import { closeThenNavigate } from '@/hooks/useBackToClose';
import { useCircles } from '@/hooks/useCircles';
import { useCancelDares, useCheerDares } from '@/hooks/useDareMutations';
import { circleClock, circleTally } from '@/lib/circleDares';
import { parseApiDate } from '@/lib/dareCountdown';
import { STATE_LABEL, activeDeadline, canCheer, clockLeft, dareState, firstName, recipientFace, timeLeft } from '@/lib/dareView';
import { ago } from '@/lib/dareTime';
import type { Dare } from '@/types';

const nameOf = (dare: Dare) => firstName(recipientFace(dare)?.name ?? 'Someone');

/** "Suman", "Suman and Akshay", "Suman, Akshay and 3 more". */
function people(dares: Dare[]): string {
  const names = dares.map(nameOf);
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/**
 * A dare you sent to a circle: one card with the circle's name on it, however many people are in
 * it. The bottom line says who has answered; tap for each person, or straight to the dare when
 * there's only one.
 */
export default function CircleDareCard({ circle, dares }: { circle: string; dares: Dare[] }) {
  const router = useRouter();
  const clock = circleClock(dares);
  const deadline = activeDeadline(clock);
  // The circle's own photo, from the list the Circles tab already keeps.
  const circles = useCircles();
  const known = ((circles.data as any)?.data || circles.data || []) as any[];
  const photo = Array.isArray(known) ? known.find((c) => Number(c.id) === Number(clock.circle_id)) : null;

  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const [listOpen, setListOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const cancel = useCancelDares();
  const cheer = useCheerDares();

  const { waiting, doing, proof, done, out } = circleTally(dares);
  const said = doing.length + proof.length + done.length;
  const one = dares.length === 1;
  const left = deadline ? timeLeft(deadline.target) : null;
  const ring = clockLeft(clock);
  // Everyone was offered the same; someone who asked for more may have another amount.
  const rewards = new Set(dares.map((d) => Number(d.reward_amount ?? 0)));
  const reward = rewards.size === 1 ? [...rewards][0] : 0;
  const status = said === 0 ? STATE_LABEL.awaiting_response : one ? `${nameOf(dares[0])}’s in` : `${said} of ${dares.length} in`;

  const line = one
    ? waiting.length
      ? `Waiting for ${nameOf(dares[0])} to respond`
      : `${nameOf(dares[0])} said yes. We'll tell you when the proof is in.`
    : waiting.length === dares.length
      ? `Waiting for ${people(waiting)}`
      : [
          waiting.length ? `${waiting.length} to answer` : null,
          doing.length ? `${doing.length} doing it` : null,
          proof.length ? `${proof.length} to check` : null,
          done.length ? `${done.length} done` : null,
          out.length ? `${out.length} not in` : null,
        ]
          .filter(Boolean)
          .slice(0, 4)
          .join(' · ');

  const wrote = dares.filter((d) => d.talk?.unread);

  const open = () => (one ? router.push(`/dares/${dares[0].id}`) : setListOpen(true));
  // Proof that's in, or a finished dare, is theirs: calling it off only reaches people still answering or doing it.
  // Nor someone sending new proof: walking away from them is opting out, on their own dare's page.
  const stoppable = [...waiting, ...doing.filter((d) => !d.asked_again)];
  const callOff = doing.length > 0;
  // One tap cheers on everyone who's doing it.
  const cheerable = doing.filter((d) => canCheer(d, 'creator'));

  return (
    <>
      <article
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target === e.currentTarget) open();
        }}
        role={one ? 'link' : 'button'}
        tabIndex={0}
        aria-label={`${clock.title}, sent to ${circle}. ${status}`}
        className="pact-card relative mx-1.5 cursor-pointer overflow-visible rounded-[22px] bg-white sm:mx-0"
      >
        <div className="flex min-h-[50px] items-center gap-2.5 pl-3.5 pr-0.5">
          {/* The circle's name opens the circle, like a person's opens their profile. */}
          <div className="flex min-w-0 flex-1">
            <Link href={`/circles/${clock.circle_id}`} onClick={(e) => e.stopPropagation()} className="flex min-w-0 items-center gap-2.5 text-[var(--ink)]">
              <span className="inline-flex h-[34px] w-[34px] shrink-0 overflow-hidden rounded-full">
                <Avatar name={circle} avatarUrl={photo?.photo_url || photo?.avatar_url} size={34} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold leading-[17px]">{circle}</span>
                <span className="block truncate text-[12px] leading-[16px] text-[var(--muted)]">
                  Circle · Sent by you · {ago(clock.created_at)}
                </span>
              </span>
            </Link>
          </div>
          {stoppable.length > 0 && (
            <div onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setMenuOpen(true)} aria-label="Dare options" aria-haspopup="dialog" className="flex size-11 items-center justify-center text-[var(--muted)]">
                <MoreHorizontal className="size-5" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 px-3.5 pt-1">
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-balance break-words text-[16.5px] font-semibold leading-[1.25] tracking-[-0.005em] text-[var(--ink)]">{clock.title}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] leading-[17px] text-[var(--muted)]">
              <span className="flex items-center gap-1 font-semibold text-[var(--navy)]">
                {said > 0 && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                {status}
              </span>
              {left && (
                <span>
                  · {left} to {deadline!.verb}
                </span>
              )}
              {reward > 0 && (
                <span>
                  · {one ? `You pay ₹${reward}` : `₹${reward} each`}
                </span>
              )}
            </p>
          </div>
          {deadline && <CircleWatch size={56} elapsed={ring != null ? 1 - ring : 0} endsAt={parseApiDate(deadline.target)?.getTime() ?? null} state="running" />}
        </div>

        <div className="flex min-h-[52px] items-center gap-2.5 px-3.5 py-1">
          {!one && (
            <span className="flex shrink-0 -space-x-2" aria-hidden="true">
              {dares.slice(0, 4).map((d) => (
                <span key={d.id} className="inline-flex size-[26px] overflow-hidden rounded-full border-2 border-white">
                  <Avatar name={recipientFace(d)?.name ?? 'Someone'} avatarUrl={recipientFace(d)?.avatarUrl} size={22} />
                </span>
              ))}
            </span>
          )}
          <p className="min-w-0 flex-1 text-[12.5px] leading-[1.35] text-[var(--muted)]">
            {line}
            {wrote.length > 0 && <b className="block font-semibold text-[var(--navy)]">{people(wrote)} wrote to you</b>}
          </p>
          {cheerable.length > 0 ? (
            <button
              type="button"
              disabled={cheer.isPending}
              onClick={(e) => {
                e.stopPropagation();
                cheer.mutate(cheerable);
              }}
              className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--navy)] px-4 text-[13px] font-semibold text-white transition active:scale-95 disabled:opacity-50"
            >
              <PartyPopper className="size-4" strokeWidth={2.2} aria-hidden="true" />
              {cheer.isPending ? 'Sending…' : cheerable.every((d) => d.cheer?.count) ? 'Cheer again' : 'Cheer'}
            </button>
          ) : (
            !one && <ChevronRight className="size-5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
          )}
        </div>
      </article>

      <Sheet open={listOpen} onClose={() => setListOpen(false)} label={`Everyone dared in ${circle}`}>
        <SheetTitle sub={clock.title}>{circle}</SheetTitle>
        <SheetGroup>
          {dares.map((d) => {
            const face = recipientFace(d);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => closeThenNavigate(() => setListOpen(false), () => router.push(`/dares/${d.id}${d.talk?.unread ? '?talk=1' : ''}`))}
                className="flex min-h-[54px] w-full items-center gap-3 px-4 py-2 text-left active:bg-[var(--card-muted)]"
              >
                <span className="inline-flex size-9 shrink-0 rounded-full">
                  <Avatar name={face?.name ?? 'Someone'} avatarUrl={face?.avatarUrl} onFire={face?.onFire} size={36} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-bold leading-snug">{face?.name ?? 'Someone'}</span>
                  <span className="block truncate text-[12.5px] leading-snug text-[var(--muted)]">{STATE_LABEL[dareState(d)]}{d.talk?.unread ? <b className="font-semibold text-[var(--navy)]"> · New message</b> : null}</span>
                </span>
                <ChevronRight className="-mr-1 size-5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
              </button>
            );
          })}
        </SheetGroup>
      </Sheet>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Dare options">
        <SheetTitle>{clock.title}</SheetTitle>
        <SheetGroup>
          <SettingsButton
            icon={<X className="size-4" aria-hidden="true" />}
            title={callOff ? 'Call off dare' : 'Cancel dare'}
            danger
            onClick={() => {
              setMenuOpen(false);
              setConfirm(true);
            }}
          />
        </SheetGroup>
      </Sheet>
      <ConfirmModal
        isOpen={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          await cancel.mutateAsync(stoppable.map((d) => d.id));
          setConfirm(false);
        }}
        title={callOff ? 'Call off this dare?' : 'Cancel this dare?'}
        description={
          callOff
            ? `It ends for ${people(stoppable)}. It won't count as a fail for anyone${proof.length + done.length > 0 ? ', and proof already posted stays' : ''}.`
            : `${one ? nameOf(dares[0]) : `Nobody ${said + out.length > 0 ? 'else ' : ''}in ${circle}`} ${one ? "won't be able to" : 'will be able to'} accept it.`
        }
        confirmLabel={callOff ? 'Call off' : 'Cancel dare'}
        cancelLabel="Keep it"
        destructive
        loading={cancel.isPending}
      />
    </>
  );
}
