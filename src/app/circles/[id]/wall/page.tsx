'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  circlePublicWallService,
  type CirclePublicWallSummary,
  type CirclePublicWallPact,
  type CirclePublicWallProof,
} from '@/services/circlePublicWallService';
import { circleService } from '@/services/api';
import { useAuthStore } from '@/store/auth';
import LogoMark from '@/components/LogoMark';
import LogoSpinner from '@/components/LogoSpinner';
import { Lock } from 'lucide-react';
import CircleCover from '@/components/circles/CircleCover';
import EmptyTicket from '@/components/ui/EmptyTicket';
import Panel from '@/components/ui/Panel';
import { circleInitials } from '@/lib/circleInitials';
import { lastDayOn } from '@/lib/pactEnded';

/**
 * Public, no-login wall for a circle. Reachable by scanning the circle's QR
 * code. Deliberately does not use useRequireAuth: it must render for a
 * signed-out visitor. The wall endpoint only returns what the backend has
 * already restricted to public items.
 */
export default function CirclePublicWallPage() {
  const params = useParams();
  const circleId = Number(params.id);
  const user = useAuthStore((s) => s.user);

  const [circle, setCircle] = useState<CirclePublicWallSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isMember, setIsMember] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      // A private circle's invite link carries its key (?k=); without it the wall is not found.
      const key = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('k') : null;
      const result = await circlePublicWallService.getWall(circleId, key);
      if (!active) return;
      setCircle(result);
      setNotFound(!result);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [circleId]);

  useEffect(() => {
    if (!user) {
      setIsMember(false);
      return;
    }
    let active = true;
    circleService
      .getById(circleId)
      .then((res) => {
        if (active) setIsMember(!!res.data?.is_member);
      })
      .catch(() => {
        if (active) setIsMember(false);
      });
    return () => {
      active = false;
    };
  }, [user, circleId]);

  return (
    <main id="main" className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <TopBar signedIn={!!user} />
      {loading ? (
        <div className="flex min-h-[60vh] items-center justify-center">
          <LogoSpinner size={32} />
        </div>
      ) : notFound || !circle ? (
        <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
          <div className="w-full max-w-sm">
            <EmptyTicket tone="over" title="Circle not found" body="The link may be old, or the circle was deleted." />
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-md px-6 pb-24 pt-6">
          <WallHeader circle={circle} isMember={isMember} signedIn={!!user} />
          {hasPublicContent(circle) ? (
            <>
              {circle.proofs ? <ProofGallery proofs={circle.proofs} /> : <PublicPactList pacts={circle.pacts} />}
              <p className="mt-10 text-[12.5px] text-[var(--muted)]">
                Only photos a member chose to make public appear here. Nothing is added automatically.
              </p>
            </>
          ) : (
            <NothingPublicYet isPrivate={circle.is_private} isMember={isMember} />
          )}
        </div>
      )}
    </main>
  );
}

function TopBar({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-md items-center justify-between px-6 py-4">
      <LogoMark size={18} />
      {!signedIn && (
        <Link href="/auth/login" className="text-[13px] font-semibold text-[var(--navy)]">
          Sign in
        </Link>
      )}
    </header>
  );
}

function hasPublicContent(circle: CirclePublicWallSummary) {
  return circle.proofs ? circle.proofs.length > 0 : circle.pacts.length > 0;
}

/** One calm empty state instead of "No public proofs yet" plus a footer saying the same. */
function NothingPublicYet({ isPrivate, isMember }: { isPrivate: boolean; isMember: boolean }) {
  return (
    <div className="mt-8">
      <EmptyTicket
        tone="over"
        icon={<Lock className="size-8" strokeWidth={1.9} aria-hidden="true" />}
        title="Nothing shared publicly yet"
        body={<>Check-ins stay inside the circle unless a member makes one public. {isMember ? 'Open the circle to see them.' : isPrivate ? 'Ask to join to see them.' : 'Join to see them and post your own.'}</>}
      />
    </div>
  );
}

function MiniRing({ circle }: { circle: CirclePublicWallSummary }) {
  return (
    <div className="relative h-[64px] w-[64px] shrink-0" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <circle cx="50" cy="50" r="40" fill="none" stroke="var(--hairline)" strokeWidth="1.6" />
      </svg>
      <div className="absolute inset-[16%] flex items-center justify-center overflow-hidden rounded-full bg-[var(--card)] text-[13.5px] font-bold text-[var(--navy)]">
        {circle.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={circle.photo_url} alt="" className="h-full w-full object-cover" />
        ) : (
          circle.icon_emoji || circleInitials(circle.name)
        )}
      </div>
    </div>
  );
}

function WallHeader({ circle, isMember, signedIn }: { circle: CirclePublicWallSummary; isMember: boolean; signedIn: boolean }) {
  const access = circle.is_private ? 'private, join by request' : 'open to join';
  const subtitle = circle.member_count != null ? `${circle.member_count} ${circle.member_count === 1 ? 'member' : 'members'} · ${access}` : access;
  const action = isMember ? 'Open circle' : circle.is_private ? 'Ask to join' : signedIn ? 'Join circle' : 'Sign in to join';
  // Keep the invite key so a private circle's page opens for someone who isn't in it yet.
  const inviteKey = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('k') : null;
  const circlePath = inviteKey ? `/circles/${circle.id}?k=${encodeURIComponent(inviteKey)}` : `/circles/${circle.id}`;
  const joinHref = signedIn ? circlePath : `/auth/login?next=${encodeURIComponent(circlePath)}`;
  return (
    <section className="flex flex-col gap-4">
      {/* Ring above the name: a long name gets the full width instead of a narrow column beside the ring. */}
      {circle.cover_url && <CircleCover url={circle.cover_url} className="aspect-[16/7] w-full rounded-[22px]" />}
      <div className={circle.cover_url ? 'relative z-10 -mt-14 ml-3 w-fit rounded-full bg-[var(--paper)] p-1' : undefined}>
        <MiniRing circle={circle} />
      </div>
      <div className="min-w-0">
        <h1 className="text-[24px] font-bold leading-[1.08] tracking-[-0.015em] [text-wrap:balance]">{circle.name}</h1>
        <p className="mt-1.5 text-[12.5px] text-[var(--muted)]">{subtitle}</p>
      </div>
      {circle.description && <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--ink-soft)]">{circle.description}</p>}
      <Link
        href={joinHref}
        className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-[var(--navy)] px-6 text-[14.5px] font-semibold text-[var(--card)] transition-colors hover:bg-[var(--navy-hover)]"
      >
        {action}
      </Link>
    </section>
  );
}

function startOfWeek(d: Date) {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - day);
  return copy;
}

function formatDay(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}

function ProofGallery({ proofs }: { proofs: CirclePublicWallProof[] }) {
  const groups = useMemo(() => {
    const thisWeek = startOfWeek(new Date()).getTime();
    const sorted = [...proofs].sort((a, b) => +new Date(b.submitted_at) - +new Date(a.submitted_at));
    return {
      recent: sorted.filter((p) => startOfWeek(new Date(p.submitted_at)).getTime() >= thisWeek),
      earlier: sorted.filter((p) => startOfWeek(new Date(p.submitted_at)).getTime() < thisWeek),
    };
  }, [proofs]);

  if (proofs.length === 0) {
    return <p className="mt-10 text-[13px] text-[var(--muted)]">No public proofs yet.</p>;
  }
  return (
    <div className="mt-10 flex flex-col gap-10">
      {groups.recent.length > 0 && <Columns title="This week" proofs={groups.recent} />}
      {groups.earlier.length > 0 && <Columns title="Earlier" proofs={groups.earlier} />}
    </div>
  );
}

function Columns({ title, proofs }: { title: string; proofs: CirclePublicWallProof[] }) {
  const left = proofs.filter((_, i) => i % 2 === 0);
  const right = proofs.filter((_, i) => i % 2 === 1);
  return (
    <section>
      <h2 className="text-[17px] font-bold tracking-[-0.0125em]">{title}</h2>
      <div className="mt-4 flex gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-[18px]">{left.map((p) => <Tile key={p.id} proof={p} />)}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-[18px] pt-7">{right.map((p) => <Tile key={p.id} proof={p} />)}</div>
      </div>
    </section>
  );
}

function Tile({ proof }: { proof: CirclePublicWallProof }) {
  return (
    <figure>
      {/* Natural aspect ratio on purpose: no fixed height, no crop. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={proof.image_url} alt={`Proof for ${proof.pact_title}`} loading="lazy" className="block h-auto w-full rounded-[3px] bg-[var(--tan)]" />
      <figcaption className="mt-2">
        <p className="text-[13px] font-semibold leading-tight">{proof.pact_title}</p>
        <p className="mt-0.5 text-[12px] text-[var(--muted)]">
          {[proof.member_name, formatDay(proof.submitted_at)].filter(Boolean).join(' · ')}
        </p>
      </figcaption>
    </figure>
  );
}

/**
 * Fallback while the wall endpoint does not return proof images: list the
 * public pacts as plain rows. No photos are invented.
 */
function PublicPactList({ pacts }: { pacts: CirclePublicWallPact[] }) {
  return (
    <Panel title="Public pacts" className="mt-8">
          {pacts.map((pact) => (
            <div key={pact.id} className="px-4 py-3">
              <p className="text-[14.5px] font-bold leading-snug">{pact.title}</p>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">
                {pact.participant_count} {pact.participant_count === 1 ? 'person' : 'people'} · last day {lastDayOn(pact.end_date)}
              </p>
            </div>
          ))}
    </Panel>
  );
}
