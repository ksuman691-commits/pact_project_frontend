'use client';

import { useState } from 'react';
import { Check, Layers, Lock, Play } from 'lucide-react';
import Avatar from '@/components/Avatar';
import ProfileLink from '@/components/ProfileLink';
import Panel from '@/components/ui/Panel';
import OpenDareProofViewer from '@/components/dares/OpenDareProofViewer';
import { useOpenDarePeople } from '@/hooks/useDareQueries';
import { ago } from '@/lib/dareTime';
import { firstName } from '@/lib/dareView';
import type { OpenDarePerson } from '@/types';

const nameOf = (p: OpenDarePerson) => p.person.full_name || p.person.username || 'Someone';

/**
 * A dare sent to everyone: who's in, and what they posted (owner, 31 Dec 2026). You see the
 * photos and videos once you've posted yours; until then, only who's in. The sender sees them all.
 * The server decides (backend app/services/open_dare_wall.py); a locked answer has no links in it.
 */
export default function OpenDarePeople({ openDareId, mineAbove = false }: {
  openDareId?: number | null;
  /** Your own dare's page: your proof is already on the card above, so the grid is the others'. */
  mineAbove?: boolean;
}) {
  const { data: wall } = useOpenDarePeople(openDareId);
  const [viewing, setViewing] = useState<number | null>(null);

  if (!wall?.shared) return null;
  const canStillPost = wall.people.some((p) => p.is_me && p.state === 'doing');
  const { in_count: inCount, posted_count: posted } = wall;

  // Not in it: two numbers, and what taking it means, before they take it.
  if (wall.role === 'viewer') {
    return (
      <Panel title="Who’s in" tone="people" className="mx-1.5 sm:mx-0" aside={<Count>{inCount ? `${inCount} in · ${posted} posted` : 'Nobody yet'}</Count>}>
        <p className="px-4 py-3.5 text-[13px] leading-[1.45] text-[var(--muted)]">
          Take it and the others in it see your name. Once you post, you see each other&apos;s photos and videos.
        </p>
      </Panel>
    );
  }

  if (inCount === 0 && wall.people.length === 0) return null;

  const shown = wall.can_see_proofs ? wall.people.filter((p) => p.proof_media.some((m) => m.url)) : [];
  const tiles = mineAbove ? shown.filter((p) => !p.is_me) : shown;
  const rest = wall.people.filter((p) => !shown.includes(p));

  return (
    <>
      <Panel title={!wall.can_see_proofs ? 'Who’s in' : mineAbove ? 'What the others posted' : 'What everyone posted'} tone="people" className="mx-1.5 sm:mx-0" aside={<Count>{`${inCount} in · ${posted} posted`}</Count>}>
        {!wall.can_see_proofs && (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--dare)] text-[var(--navy)]" aria-hidden="true">
              <Lock className="size-4" strokeWidth={2.3} />
            </span>
            <p className="min-w-0 text-[13px] leading-[1.4]">
              {canStillPost ? 'Post yours to see what the others posted.' : 'Only people who posted can see the photos and videos.'}
            </p>
          </div>
        )}
        {tiles.length > 0 && (
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3.5 p-3.5">
            {tiles.map((p) => (
              <li key={p.dare_id} className="min-w-0">
                <Tile person={p} onOpen={() => setViewing(p.dare_id)} />
                <ProfileLink username={p.person.username} className="mt-1.5 flex min-h-[32px] items-center gap-2 text-[var(--ink)]">
                  <Avatar name={nameOf(p)} avatarUrl={p.person.avatar_url} size={26} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.is_me ? 'You' : firstName(nameOf(p))}</span>
                  <span className="shrink-0 text-[12px] text-[var(--muted)]">{ago(p.posted_at).replace(' ago', '')}</span>
                </ProfileLink>
              </li>
            ))}
          </ul>
        )}
        {wall.can_see_proofs && tiles.length === 0 && <p className="px-4 py-3.5 text-[13px] text-[var(--muted)]">{mineAbove ? 'Nobody else has posted yet.' : 'Nobody has posted yet.'}</p>}
        {rest.map((p) => (
          <ProfileLink key={p.dare_id} username={p.person.username} className="flex min-h-[56px] items-center gap-3 px-4 py-2 text-[var(--ink)]">
            <Avatar name={nameOf(p)} avatarUrl={p.person.avatar_url} onFire={p.person.on_fire} size={36} />
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{p.is_me ? 'You' : nameOf(p)}</span>
            {p.state === 'posted' ? (
              <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-[var(--navy)]">
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                Posted
              </span>
            ) : (
              <span className="shrink-0 text-[12.5px] text-[var(--muted)]">{p.is_me ? 'To post' : 'Doing it'}</span>
            )}
          </ProfileLink>
        ))}
      </Panel>
      {viewing !== null && <OpenDareProofViewer people={tiles} startAt={viewing} sender={wall.role === 'sender'} onClose={() => setViewing(null)} />}
    </>
  );
}

function Count({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-[var(--muted)]">{children}</span>;
}

function Tile({ person, onOpen }: { person: OpenDarePerson; onOpen: () => void }) {
  const media = person.proof_media.filter((m) => m.url);
  const first = media[0];
  const video = first.type === 'video';
  const who = person.is_me ? 'your' : `${firstName(nameOf(person))}'s`;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${who} ${video ? 'video' : media.length > 1 ? 'photos' : 'photo'}`}
      className="relative block aspect-[4/5] w-full overflow-hidden rounded-[14px] bg-[var(--card-muted)] transition active:scale-[0.98]"
    >
      {video ? (
        // "#t=0.1" makes phones paint the first frame.
        <video src={`${first.url}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" className="size-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={first.url as string} alt="" loading="lazy" className="size-full object-cover" />
      )}
      {(video || media.length > 1) && (
        <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center gap-1 rounded-full bg-black/60 px-2 text-[12px] font-bold text-white" aria-hidden="true">
          {video ? <Play className="size-3.5" fill="currentColor" strokeWidth={0} /> : <><Layers className="size-3.5" strokeWidth={2.4} />{media.length}</>}
        </span>
      )}
    </button>
  );
}
