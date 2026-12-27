'use client';

import ProfileLink from '@/components/ProfileLink';
import Link from 'next/link';
import { Zap } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { useClaimDare } from '@/hooks/useDareMutations';
import { creatorFace, dareRole, firstName, takenLine, timeLeft } from '@/lib/dareView';
import { useAuthStore } from '@/store/auth';
import type { Dare } from '@/types';

/** A dare anyone on CirclePact can take: who, what, how long it's open, and one tap to take it. */
export default function OpenDareRow({ dare }: { dare: Dare }) {
  const { user } = useAuthStore();
  const claim = useClaimDare();
  const yours = dareRole(dare, user?.id) === 'creator';
  const face = creatorFace(dare);
  const left = timeLeft(dare.respond_by);

  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      {/* The whole row opens the dare; the photo and the name on it open the person. */}
      <div className="relative flex min-w-0 flex-1 items-center gap-3 text-[var(--ink)]">
        <ProfileLink username={face.username} name={face.name} className="relative z-10 shrink-0 self-start rounded-full">
          <Avatar name={face.name} avatarUrl={face.avatarUrl} onFire={face.onFire} size={44} />
        </ProfileLink>
        <div className="min-w-0 flex-1">
          <Link href={`/dares/${dare.id}`} className="text-[13.5px] font-extrabold leading-[1.25] tracking-[-0.005em] text-[var(--ink)] after:absolute after:inset-0">
            <span className="line-clamp-2">{dare.title}</span>
          </Link>
          <div className="mt-0.5 text-[12.5px] leading-[1.35] text-[var(--muted)]">
            {yours ? 'Your dare' : <ProfileLink username={face.username} className="cp-hit relative z-10 font-semibold">{firstName(face.name)}</ProfileLink>} · {takenLine(dare)}
            {left ? ` · ${left} left` : ''}
          </div>
        </div>
      </div>
      {!yours && (
        <button
          type="button"
          disabled={claim.isPending}
          onClick={() => claim.mutate(dare.id)}
          aria-label={`Take the dare: ${dare.title}`}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--navy)] px-4 text-[13px] font-extrabold text-[var(--dare)] transition active:scale-95 disabled:opacity-50"
        >
          <Zap className="size-4" strokeWidth={0} fill="currentColor" aria-hidden="true" />
          {claim.isPending ? 'Taking…' : 'Take it'}
        </button>
      )}
    </div>
  );
}
