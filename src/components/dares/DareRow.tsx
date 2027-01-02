'use client';

import Link from 'next/link';
import Avatar from '@/components/Avatar';
import ProfileLink from '@/components/ProfileLink';
import { parseApiDate } from '@/lib/dareCountdown';
import { STATE_LABEL, creatorFace, dareRole, dareState, firstName, recipientFace, rewardLine } from '@/lib/dareView';
import { useAuthStore } from '@/store/auth';
import { daredCircle } from '@/lib/circleDares';
import type { Dare } from '@/types';

function shortDate(raw?: string | null): string {
  const at = parseApiDate(raw);
  return at ? at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
}

/**
 * One finished dare as a compact row for "Done by you": who, what, when, the
 * money, and the proof as a thumbnail or a short quote. Tap it for the full dare.
 * About five fit on a screen, where the big card fitted one.
 */
export default function DareRow({ dare }: { dare: Dare }) {
  const { user } = useAuthStore();
  const role = dareRole(dare, user?.id);
  const state = dareState(dare);
  const creator = creatorFace(dare);
  const recipient = recipientFace(dare);
  // Only an open dare nobody took ends up here; the ones people took show as their own dares.
  const openDare = Boolean(dare.is_open);
  const face = openDare ? creator : role === 'creator' ? recipient ?? { name: 'Someone' } : creator;
  const other = firstName(face.name);
  const when = shortDate(dare.completed_at || dare.created_at);
  const circle = daredCircle(dare);
  const who = openDare ? 'You dared everyone' : role === 'creator' ? (circle ? `${other} in ${circle}` : `You dared ${other}`) : role === 'doer' ? `${other} dared ${circle ?? 'you'}` : `${other}'s dare`;
  // The person's name inside that sentence opens their profile.
  const [before, after] = !openDare && who.includes(other) ? [who.slice(0, who.indexOf(other)), who.slice(who.indexOf(other) + other.length)] : [who, null];
  const money = rewardLine(dare, role);
  const photo = dare.proof_type !== 'video' && dare.proof_url && (state === 'completed' || state === 'awaiting_review') ? dare.proof_url : null;
  const done = state === 'completed';
  const status = openDare ? 'No takers' : dare.opted_out ? (role !== 'viewer' && money) || 'Opted out' : STATE_LABEL[state];

  return (
    <div className="relative flex items-center gap-3 px-3.5 py-3 text-[var(--ink)] transition active:bg-[var(--card-muted)]">
      {/* The whole row opens the dare; the photo and the name on it open the person. */}
      <ProfileLink username={openDare ? null : face.username} name={face.name} className="relative z-10 shrink-0 rounded-full">
        <Avatar name={face.name} avatarUrl={face.avatarUrl} onFire={face.onFire} size={44} />
      </ProfileLink>
      <span className="min-w-0 flex-1">
        <Link
          href={`/dares/${dare.id}${dare.talk?.unread ? '?talk=1' : ''}`}
          className="text-[13.5px] font-extrabold leading-tight tracking-[-0.005em] text-[var(--ink)] after:absolute after:inset-0"
          aria-label={`${dare.title}. ${who}, ${when}. ${done ? (money ?? 'Done') : status}${dare.talk?.unread ? `. New message from ${other}` : ''}`}
        >
          <span className="line-clamp-1">{dare.title}</span>
        </Link>
        <span className="mt-0.5 block truncate text-[12.5px] text-[var(--muted)]">
          {before}
          {after != null && <><ProfileLink username={face.username} className="relative z-10 py-1 font-semibold">{other}</ProfileLink>{after}</>} · {when}
        </span>
        {/* A note sent with the proof reads as a quote, not a full-screen card. */}
        {dare.proof_caption && (
          <span className="mt-1 line-clamp-1 rounded-[4px_12px_12px_12px] bg-[var(--card-muted)] px-2 py-0.5 text-[12.5px] font-semibold text-[var(--ink)]">
            “{dare.proof_caption}”
          </span>
        )}
        {(dare.talk?.unread ?? 0) > 0 && dare.talk?.last && (
          <span className="mt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink)]">
            <span className="size-2 shrink-0 rounded-full bg-[var(--navy)]" aria-hidden="true" />
            <span className="min-w-0 truncate">{dare.talk.last.mine ? 'You' : other}: {dare.talk.last.body}</span>
          </span>
        )}
        {dare.can_ask_second_look && <span className="mt-0.5 block text-[12.5px] font-semibold text-[var(--navy)]">Did it? Ask for a second look</span>}
      </span>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="size-10 shrink-0 rounded-[10px] object-cover" />
      )}
      <span
        className="max-w-[92px] shrink-0 rounded-[11px] px-2 py-1 text-center text-[12px] font-extrabold leading-tight"
        style={
          !done
            ? { background: 'var(--card-muted)', color: 'var(--muted)' }
            : money && role === 'doer'
              ? { background: '#E9EEF8', color: '#243B70' }
              : { background: 'var(--card-muted)', color: 'var(--ink)' }
        }
      >
        {done ? money ?? 'Done' : status}
      </span>
    </div>
  );
}
