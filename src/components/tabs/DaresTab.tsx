'use client';

import CircleMark from '@/components/brand/CircleMark'
import EmptyTicket from '@/components/ui/EmptyTicket'
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useTabSearchParams } from '@/components/tabs/tabPanel';
import { Camera, Check, ChevronLeft, Zap, WifiOff } from 'lucide-react';
import PageHero from '@/components/PageHero';
import HeroStats, { HeroSteps, TinyFace, type HeroStat } from '@/components/HeroStats';
import { BoltBadge, CheckBadge, HourglassBadge } from '@/components/hero/HeroBadges';
import DareCard from '@/components/DareCard';
import DareRow from '@/components/dares/DareRow';
import OpenDareRow from '@/components/dares/OpenDareRow';
import CreateDareModal from '@/components/CreateDareModal';
import PausedNote from '@/components/app/PausedNote';
import { usePaused } from '@/lib/appStatus';
import { useDareFeed, useMyDares, useOpenDares } from '@/hooks/useDareQueries';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { STATE_LABEL, activeDeadline, creatorFace, dareRole, dareState, firstName, isActive, nextStep, recipientFace, timeLeft, type DareFace } from '@/lib/dareView';
import type { Dare } from '@/types';
import PageSearch, { type PageSearchItem } from '@/components/search/PageSearch';
import Avatar from '@/components/Avatar';

/**
 * What the list shows. The three boxes in the yellow top choose it (26 Dec 2026): tap one for just
 * those dares, tap it again for all. There used to be For you / Sent / Done by you buttons under
 * them, splitting the same dares a second way. Discover opens from the end of the list.
 */
type View = 'all' | 'move' | 'play' | 'done' | 'discover';

const EMPTY: Record<View, { title: string; body: string; cta?: 'create' | 'discover' }> = {
  all: { title: 'No dares right now', body: 'When someone dares you, it shows up here with a clock. Or dare one person to do one thing, soon.', cta: 'create' },
  move: { title: 'Nothing waiting on you', body: 'When a dare needs your answer, your proof or your check, it shows up here with a clock.', cta: 'discover' },
  play: { title: 'Nothing in play', body: 'Dares you sent, and ones you took on, wait here while it is the other person\'s turn.', cta: 'create' },
  done: { title: 'Nothing done yet', body: 'Dares you finish, and dares you mark done for friends, land here.' },
  discover: { title: 'Nothing here yet', body: 'Dares open to everyone, and finished ones people choose to show off, appear here.', cta: 'create' },
};

// useSearchParams needs a Suspense boundary or `next build` fails prerendering.
export default function DaresTab() {
  return (
    <Suspense fallback={null}>
      <DaresTabInner />
    </Suspense>
  );
}

function DaresTabInner() {
  const searchParams = useTabSearchParams();
  const { user, isInitialized } = useRequireAuth();
  const [view, setView] = useState<View>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Links from Home, pushes and the "Dare sent." screen: ?tab=for-you|sent|discover|history, plus
  // the older ?tab=expired and ?status=accepted|completed.
  const tabParam = searchParams.get('tab');
  const statusParam = searchParams.get('status');
  const createdParam = searchParams.get('created');
  useEffect(() => {
    if (tabParam === 'discover') setView('discover');
    else if (tabParam === 'history' || tabParam === 'expired' || statusParam === 'completed') setView('done');
    // A dare you just sent is the first card in play.
    else if (tabParam === 'sent') setView('play');
    else if (tabParam === 'for-you' || statusParam === 'accepted') setView('all');
  }, [tabParam, statusParam, createdParam]);

  // Gate on auth: on a hard reload this page mounts before the session is restored.
  const mine = useMyDares({ enabled: isInitialized && !!user });
  const feed = useDareFeed();
  const openQuery = useOpenDares({ enabled: isInitialized && !!user });
  const all: Dare[] = useMemo(() => mine.data?.pages?.flatMap((page: any) => page.data) || [], [mine.data]);
  const discover: Dare[] = useMemo(() => feed.data?.pages?.flatMap((page: any) => page.data) || [], [feed.data]);

  const openDares: Dare[] = useMemo(() => openQuery.data?.pages?.flatMap((page: any) => page.data) || [], [openQuery.data]);

  const lists = useMemo(() => {
    const move: Dare[] = [];
    const play: Dare[] = [];
    const history: Dare[] = [];
    let doneByYou = 0;
    let won = 0;
    let paid = 0;
    let soonest: number | null = null;
    const waitingOn: DareFace[] = [];
    for (const dare of all) {
      // An open dare that's over and that people took lives on as each of their dares.
      if (dare.is_open && !isActive(dare) && (dare.recipient_count ?? 0) > 0) continue;
      const role = dareRole(dare, user?.id);
      const mineToAct = nextStep(dare, role) !== null;
      // A finished dare with nothing left for you to do (a reward on its way to you, say)
      // belongs with the finished ones, not in play with no button on it.
      const finishedForMe = dareState(dare) === 'completed' && !mineToAct;
      if (isActive(dare) && !finishedForMe) {
        (mineToAct ? move : play).push(dare);
        // Done, with a reward still to settle: also in Done, so its number matches its list.
        if (dareState(dare) === 'completed') history.push(dare);
        if (mineToAct) {
          const dl = activeDeadline(dare);
          const at = dl ? new Date(/[Zz]|[+-]\d{2}:?\d{2}$/.test(dl.target) ? dl.target : `${dl.target}Z`).getTime() : NaN;
          if (!Number.isNaN(at) && (soonest == null || at < soonest)) soonest = at;
        } else {
          const face = role === 'creator' ? recipientFace(dare) : creatorFace(dare);
          if (face && !waitingOn.some((f) => f.name === face.name)) waitingOn.push(face);
        }
      } else {
        history.push(dare);
      }
      // Counts dares you did and dares you sent and marked done: both are
      // "done" from where you sit, and both live in History.
      if (role !== 'viewer' && dareState(dare) === 'completed') {
        doneByYou += 1;
        if (dare.reward_amount) {
          if (role === 'doer') won += Number(dare.reward_amount);
          else paid += Number(dare.reward_amount);
        }
      }
    }
    // Done first (newest on top), then the ones that didn't happen.
    const finishedAt = (d: Dare) => new Date(d.completed_at || d.created_at).getTime();
    history.sort((a, b) => {
      const doneA = dareState(a) === 'completed' ? 0 : 1;
      const doneB = dareState(b) === 'completed' ? 0 : 1;
      return doneA !== doneB ? doneA - doneB : finishedAt(b) - finishedAt(a);
    });
    // Waiting on you: whatever runs out soonest.
    const endsAt = (d: Dare) => {
      if (dareState(d) === 'completed') return Infinity; // only a reward to settle: no clock on it
      const target = activeDeadline(d)?.target ?? d.respond_by;
      const at = new Date(/[Zz]|[+-]\d{2}:?\d{2}$/.test(target) ? target : `${target}Z`).getTime();
      return Number.isNaN(at) ? Infinity : at;
    };
    move.sort((a, b) => endsAt(a) - endsAt(b));
    // In play: newest on top, so one you just sent is right there.
    play.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return { move, play, history, doneByYou, won, paid, soonest: soonest as number | null, waitingOn };
  }, [all, user?.id]);

  const daresPaused = usePaused('dares');
  const discoverPaused = usePaused('discover');
  const discovering = view === 'discover';
  const query = discovering ? feed : mine;
  const loading = discovering ? feed.isLoading || openQuery.isLoading : mine.isLoading || !isInitialized;
  // The full list ends with a few dares anyone can take; Discover starts with all of them.
  const canTake = openDares.filter((d) => dareRole(d, user?.id) !== 'creator');
  const openShown = discoverPaused || daresPaused ? [] : discovering ? openDares : view === 'all' ? canTake.slice(0, 3) : [];
  const groups: { title: string | null; dares: Dare[] }[] = (
    view === 'all'
      ? [{ title: 'Your move', dares: lists.move }, { title: 'In play', dares: lists.play }]
      : [{ title: null, dares: view === 'move' ? lists.move : view === 'play' ? lists.play : view === 'done' ? lists.history : discover }]
  ).filter((g) => g.dares.length > 0);
  const nothingShown = groups.length === 0;
  const firstNotDone = view === 'done' ? lists.history.findIndex((d) => dareState(d) !== 'completed') : -1;
  const toggle = (next: View) => setView((current) => (current === next ? 'all' : next));
  const nextLeft = lists.soonest != null ? timeLeft(new Date(lists.soonest).toISOString()) : null;
  const faces = lists.waitingOn;
  const nothingYet = mine.isSuccess && all.length === 0;

  const searchItem = (d: Dare): PageSearchItem => {
    const role = dareRole(d, user?.id);
    const face = d.is_open ? creatorFace(d) : role === 'creator' ? recipientFace(d) ?? { name: 'Someone', avatarUrl: null } : creatorFace(d);
    const name = firstName(face.name);
    return {
      id: d.id,
      title: d.title,
      sub: `${d.is_open ? 'You dared everyone' : role === 'creator' ? `You dared ${name}` : role === 'doer' ? `${name} dared you` : `${name}'s dare`} · ${STATE_LABEL[dareState(d)]}`,
      href: `/dares/${d.id}`,
      lead: <Avatar name={face.name} avatarUrl={face.avatarUrl} size={46} />,
      words: [d.creator_full_name, d.creator_username, d.circle_name, ...(d.recipients || []).map((r) => `${r.full_name || ''} ${r.username || ''}`)].filter(Boolean).join(' '),
    };
  };

  // Each number says what it means for you right now, not just a count.
  const heroStats: HeroStat[] = [
    {
      key: 'move',
      label: 'Your move',
      value: mine.isSuccess ? lists.move.length : null,
      sub: lists.move.length > 0 ? (nextLeft ? `Next ends in ${nextLeft}` : 'Waiting on you') : 'All clear',
      icon: <BoltBadge />,
      visual: lists.move.length > 0 ? <span className="cp-pulse-dot mr-1 size-2.5 rounded-full bg-[#E5363B]" aria-hidden="true" /> : undefined,
      hint: 'Dares waiting on you to answer, post proof or review',
      // A zero steps back.
      quiet: mine.isSuccess && lists.move.length === 0,
      selected: view === 'move',
      onSelect: () => toggle('move'),
    },
    {
      key: 'play',
      label: 'In play',
      value: mine.isSuccess ? lists.play.length : null,
      sub: faces.length ? `With ${firstName(faces[0].name)}${faces.length > 1 ? ` +${faces.length - 1}` : ''}` : lists.play.length > 0 ? 'Open to all' : 'Nothing running',
      icon: <HourglassBadge />,
      // One face only: the tile's own number already shrinks the tightest of
      // the three, so a second overlapping face had no room left and its
      // wrapper's overflow-hidden was cutting it in half rather than hiding
      // it whole. "+1" in the line below still says someone else is there.
      visual: faces.length ? <TinyFace name={faces[0].name} avatarUrl={faces[0].avatarUrl} ring="var(--ink)" /> : undefined,
      hint: 'Running dares waiting on someone else',
      selected: view === 'play',
      onSelect: () => toggle('play'),
    },
    {
      key: 'done',
      label: 'Done',
      value: mine.isSuccess ? lists.doneByYou : null,
      // Which way the money went: earned (you did it) and paid (you sent it).
      sub:
        lists.won > 0 && lists.paid > 0
          ? `₹${lists.won} earned · ₹${lists.paid} paid`
          : lists.won > 0
            ? `₹${lists.won} earned`
            : lists.paid > 0
              ? `₹${lists.paid} paid`
              : lists.doneByYou > 0
                ? 'Proof checked'
                : 'None yet',
      icon: <CheckBadge />,
      hint: 'Dares you did, and dares you sent and marked done',
      selected: view === 'done',
      onSelect: () => toggle('done'),
    },
  ];

  const heroLine = !mine.isSuccess
    ? 'Loading your dares…'
    : nothingYet
      ? 'Dare one friend to do one thing. They post proof before the clock runs out.'
      : lists.move.length > 0
        ? <><b>{lists.move.length} {lists.move.length === 1 ? 'dare needs' : 'dares need'} you.</b> The clock is running.</>
        : lists.play.length > 0
          ? <><b>{lists.play.length} in play.</b> We&apos;ll tell you the moment they move.</>
          : lists.doneByYou > 0
            ? <><b>{lists.doneByYou} done.</b> Who&apos;s next?</>
            : 'Dare one person to do one thing, soon.';

  const sendAction = daresPaused ? undefined : { label: 'Send a dare', onClick: () => setCreateOpen(true), icon: <Zap className="size-4" strokeWidth={0} fill="currentColor" aria-hidden="true" /> };

  return (
    <main className="min-h-screen bg-[var(--paper)] pb-[120px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <PageHero tone="dare" title="Dares" tagline="Proof or it didn't happen" line={heroLine} busy={mine.isFetching} action={sendAction}>
          {nothingYet ? (
            <HeroSteps
              tone="dare"
              steps={[
                { icon: <Zap className="size-4" strokeWidth={0} fill="currentColor" />, title: 'Dare a friend', body: 'One thing, a clock on it' },
                { icon: <Camera className="size-4" strokeWidth={2.4} />, title: 'They post proof', body: 'Photo or video, in time' },
                { icon: <Check className="size-4" strokeWidth={3} />, title: 'Mark it done', body: 'Add a reward from ₹9' },
              ]}
            />
          ) : (
            <HeroStats tone="dare" label="Your dares at a glance" stats={heroStats} ready={mine.isSuccess} />
          )}
          {daresPaused && <PausedNote text={daresPaused} className="mt-3" />}
        </PageHero>

        <div className="h-4" />

        {all.length > 4 && (
          <div className="px-4 pb-3">
            <PageSearch
              tone="dare"
              label="Search your dares"
              placeholder="Search dares or people"
              storageKey="cp:dare-search-recent"
              items={all.map(searchItem)}
              suggested={{ title: lists.move.length ? 'Need you now' : lists.play.length ? 'In play' : 'Your dares', items: (lists.move.length ? lists.move : lists.play.length ? lists.play : all).slice(0, 5).map(searchItem) }}
              empty={(q) => ({
                title: `No dare matches “${q}”`,
                body: 'Send a new one, or look for a person.',
                primary: daresPaused ? undefined : { label: 'Send a dare', run: () => setCreateOpen(true) },
                everywhere: { label: 'Search people', kind: 'people' },
              })}
            />
          </div>
        )}

        {discovering && (
          <div className="flex items-center gap-2 px-4 pb-4">
            <button type="button" onClick={() => setView('all')} aria-label="Back to your dares" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)]">
              <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
            </button>
            <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">Discover</h2>
          </div>
        )}

        <section className={`${view === 'done' ? 'space-y-2' : 'space-y-4'} px-[10px] sm:px-6`} aria-live="polite">
          {discovering && !loading && openShown.length > 0 && (
            <OpenDares dares={openShown} more={openQuery.hasNextPage ? () => void openQuery.fetchNextPage() : undefined} moreLabel={openQuery.isFetchingNextPage ? 'Loading…' : 'Show more'} />
          )}
          {discovering && !loading && openShown.length > 0 && !nothingShown && <h2 className="px-1 pt-2 text-[17px] font-extrabold tracking-[-0.02em]">Done and shared</h2>}
          {discovering && discoverPaused ? (
            <PausedNote text={discoverPaused} />
          ) : loading ? (
            [0, 1].map((i) => (
              <div key={i} className="pact-card overflow-hidden rounded-[22px]">
                <div className="pact-shimmer aspect-[16/10]" />
                <div className="flex items-center gap-3 p-3.5">
                  <div className="pact-shimmer h-4 flex-1 rounded-full" />
                  <div className="pact-shimmer h-11 w-28 rounded-full" />
                </div>
              </div>
            ))
          ) : query.isError && nothingShown ? (
            <EmptyTicket tone="over" icon={<WifiOff className="size-8" strokeWidth={1.9} aria-hidden="true" />} title="Dares didn't load" body="Check your connection and try again.">
              <button type="button" onClick={() => query.refetch()} className="h-12 rounded-full bg-[var(--ink)] px-6 text-[15px] font-extrabold text-[var(--dare)]">
                Try again
              </button>
            </EmptyTicket>
          ) : nothingShown && openShown.length > 0 ? (
            // Nothing of your own, but there's something to take: that leads, not a big empty card.
            view === 'all' ? <p className="px-1 text-[14px] text-[var(--muted)]">Nothing running for you right now. Take one of these?</p> : null
          ) : nothingShown ? (
            <EmptyTicket tone="dare" animateKey={view} title={EMPTY[view].title} body={EMPTY[view].body}>
              {EMPTY[view].cta === 'create' && !daresPaused && (
                <button type="button" onClick={() => setCreateOpen(true)} className="flex h-12 items-center gap-2 rounded-full bg-[var(--ink)] px-6 text-[15px] font-extrabold text-[var(--dare)]">
                  <Zap className="size-4" strokeWidth={0} fill="currentColor" aria-hidden="true" />
                  Send a dare
                </button>
              )}
              {EMPTY[view].cta === 'discover' && !discoverPaused && (
                <button type="button" onClick={() => setView('discover')} className="flex h-12 items-center rounded-full border-[1.5px] border-[var(--ink)] px-6 text-[15px] font-extrabold text-[var(--ink)]">
                  Browse Discover
                </button>
              )}
            </EmptyTicket>
          ) : view === 'done' ? (
            // Finished dares as a compact list (about five on a screen); tap one for the proof.
            <>
              {[
                { title: null, items: firstNotDone === -1 ? lists.history : lists.history.slice(0, firstNotDone) },
                { title: "Didn't happen", items: firstNotDone === -1 ? [] : lists.history.slice(firstNotDone) },
              ]
                .filter((group) => group.items.length > 0)
                .map((group) => (
                  <div key={group.title ?? 'done'}>
                    {group.title && <h2 className="px-1 pb-2 pt-2 text-[15px] font-bold text-[var(--muted)]">{group.title}</h2>}
                    <div className="pact-card divide-y divide-[var(--hairline)] overflow-hidden rounded-[22px]">
                      {group.items.map((dare) => (
                        <DareRow key={dare.id} dare={dare} />
                      ))}
                    </div>
                  </div>
                ))}
            </>
          ) : (
            groups.map((group) => (
              <div key={group.title ?? view} className="space-y-4">
                {group.title && (
                  <h2 className="px-2 text-[17px] font-extrabold tracking-[-0.02em]">
                    {group.title} <span className="font-bold text-[var(--muted)]">{group.dares.length}</span>
                  </h2>
                )}
                {group.dares.map((dare, index) => (
                  <div key={dare.id} className="pact-list-item" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
                    <DareCard dare={dare} />
                  </div>
                ))}
              </div>
            ))
          )}

          {view === 'all' && !loading && openShown.length > 0 && <OpenDares dares={openShown} more={() => setView('discover')} moreLabel="See all in Discover" />}

          {!loading && query.hasNextPage && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="h-11 rounded-full border-[1.5px] border-[var(--line)] px-6 text-[14px] font-semibold text-[var(--ink)] disabled:opacity-50"
              >
                {query.isFetchingNextPage ? 'Loading…' : discovering ? 'Load more' : 'Load older dares'}
              </button>
            </div>
          )}

          {view === 'all' && !loading && openShown.length === 0 && !discoverPaused && !(query.isError && nothingShown) && (
            <button type="button" onClick={() => setView('discover')} className="mx-auto flex h-11 items-center px-4 text-[14.5px] font-extrabold underline underline-offset-4">
              See what others are daring
            </button>
          )}
        </section>
      </div>

      <CreateDareModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
    </main>
  );
}

/** Dares anyone on CirclePact can take, as one card of rows. */
function OpenDares({ dares, more, moreLabel }: { dares: Dare[]; more?: () => void; moreLabel: string }) {
  return (
    <div>
      <h2 className="px-1 pb-2 text-[17px] font-extrabold tracking-[-0.02em]">Open to everyone</h2>
      <div className="pact-card divide-y divide-[var(--hairline)] overflow-hidden rounded-[22px]">
        {dares.map((dare) => (
          <OpenDareRow key={dare.id} dare={dare} />
        ))}
        {more && (
          <button type="button" onClick={more} className="flex h-12 w-full items-center justify-center text-[14px] font-extrabold text-[var(--ink)]">
            {moreLabel}
          </button>
        )}
      </div>
    </div>
  );
}
