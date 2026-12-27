'use client';

import CircleMark from '@/components/brand/CircleMark'
import EmptyTicket from '@/components/ui/EmptyTicket'
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Columns from '@/components/tabs/Columns';
import { useTabSearchParams } from '@/components/tabs/tabPanel';
import { ChevronLeft, Zap, WifiOff } from 'lucide-react';
import TabTop, { TabLabel, TabSteps, type TabOption } from '@/components/TabTop';
import DareCard from '@/components/DareCard';
import CircleDareCard from '@/components/dares/CircleDareCard';
import DareRow from '@/components/dares/DareRow';
import OpenDareRow from '@/components/dares/OpenDareRow';
import CreateDareModal from '@/components/CreateDareModal';
import PausedNote from '@/components/app/PausedNote';
import { usePaused } from '@/lib/appStatus';
import { useHydrated } from '@/hooks/useHydrated';
import { useDareFeed, useMyDares, useOpenDares } from '@/hooks/useDareQueries';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { STATE_LABEL, activeDeadline, creatorFace, dareRole, dareState, firstName, isActive, nextStep, recipientFace, rewardOwed, timeLeft, type DareFace } from '@/lib/dareView';
import { daredCircle, gatherCircleDares } from '@/lib/circleDares';
import type { Dare } from '@/types';
import PageSearch, { type PageSearchItem } from '@/components/search/PageSearch';
import Avatar from '@/components/Avatar';

/**
 * What the list shows. The tabs in the top choose it (26 Dec 2026): what waits on you, what waits on
 * someone else, what's done. 'all' is only the moment before your dares are known, and someone with
 * none yet. Discover opens from the end of the list.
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
    else if (tabParam === 'for-you' || statusParam === 'accepted') setView('move');
  }, [tabParam, statusParam, createdParam]);

  // Gate on auth: on a hard reload this page mounts before the session is restored.
  const loaded = useMyDares({ enabled: isInitialized && !!user });
  // The bottom bar's count asks for the same list and can have it before this page is ready. Showing
  // it that early made React throw the page away and start again, logo and all.
  const hydrated = useHydrated();
  const mine = hydrated ? loaded : ({ isLoading: true } as typeof loaded);
  const feed = useDareFeed();
  const openQuery = useOpenDares({ enabled: isInitialized && !!user });
  const all: Dare[] = useMemo(() => mine.data?.pages?.flatMap((page: any) => page.data) || [], [mine.data]);
  const discover: Dare[] = useMemo(() => feed.data?.pages?.flatMap((page: any) => page.data) || [], [feed.data]);

  // A circle dare is one copy per person, and a page can end in the middle of them: get the rest.
  const last = all[all.length - 1];
  const cutOff = Boolean(last && user?.id != null && last.creator_id === user.id && daredCircle(last) && isActive(last));
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = mine;
  useEffect(() => {
    if (cutOff && hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [cutOff, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

  const openDares: Dare[] = useMemo(() => openQuery.data?.pages?.flatMap((page: any) => page.data) || [], [openQuery.data]);

  const lists = useMemo(() => {
    const move: Dare[] = [];
    const play: Dare[] = [];
    const history: Dare[] = [];
    let doneByYou = 0;
    let won = 0;
    let paid = 0;
    let soonest: number | null = null;
    const waitingOn: (DareFace & { circle?: boolean })[] = [];
    for (const dare of all) {
      // An open dare that's over and that people took lives on as each of their dares.
      if (dare.is_open && !isActive(dare) && (dare.recipient_count ?? 0) > 0) continue;
      const role = dareRole(dare, user?.id);
      const mineToAct = nextStep(dare, role) !== null;
      // A finished dare with nothing left for you to do (a reward on its way to you, say)
      // belongs with the finished ones, not in play with no button on it.
      // But money you still owe never drops out of sight: it stays in play until they can be paid.
      const owed = role === 'creator' && rewardOwed(dare) && dare.reward?.status !== 'sent';
      const finishedForMe = dareState(dare) === 'completed' && !mineToAct && !owed;
      if (isActive(dare) && !finishedForMe) {
        (mineToAct ? move : play).push(dare);
        // You did it, and there's a reward to settle: also in Done, so its number matches its list.
        // One you still owe isn't there until you've paid: it sits in one place, with its button.
        if (dareState(dare) === 'completed' && !owed) history.push(dare);
        if (mineToAct) {
          const dl = activeDeadline(dare);
          const at = dl ? new Date(/[Zz]|[+-]\d{2}:?\d{2}$/.test(dl.target) ? dl.target : `${dl.target}Z`).getTime() : NaN;
          if (!Number.isNaN(at) && (soonest == null || at < soonest)) soonest = at;
        } else {
          const circle = role === 'creator' ? daredCircle(dare) : null;
          const face = circle ? { name: circle, circle: true } : role === 'creator' ? recipientFace(dare) : creatorFace(dare);
          if (face && !waitingOn.some((f) => f.name === face.name)) waitingOn.push(face);
        }
      } else {
        history.push(dare);
      }
      // Counts dares you did and dares you sent and marked done: both are
      // "done" from where you sit, and both live in History.
      if (role !== 'viewer' && dareState(dare) === 'completed' && !owed) doneByYou += 1;
      // Money counts once it moved: when they say it arrived, or you say you sent it.
      if (role === 'doer' && dare.reward?.status === 'received') won += Number(dare.reward.amount);
      if (role === 'creator' && (dare.reward?.status === 'received' || dare.reward?.status === 'sent')) paid += Number(dare.reward.amount);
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
      const settling = dareState(d) === 'completed'; // only a reward to settle: the clock is the last day to pay, if there is one
      if (settling && !d.reward_due_at) return Infinity;
      const target = settling ? (d.reward_due_at as string) : activeDeadline(d)?.target ?? d.respond_by;
      const at = new Date(/[Zz]|[+-]\d{2}:?\d{2}$/.test(target) ? target : `${target}Z`).getTime();
      return Number.isNaN(at) ? Infinity : at;
    };
    move.sort((a, b) => endsAt(a) - endsAt(b));
    // In play: newest on top, so one you just sent is right there.
    play.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    // A dare sent to a circle is one dare in play, not one for each person in it.
    const playing = gatherCircleDares(play, all, user?.id);
    return { move, play, playing, history, doneByYou, won, paid, soonest: soonest as number | null, waitingOn };
  }, [all, user?.id]);

  // Opens on what needs you; with nothing there, on what's in play. Decided once, so answering your
  // last dare doesn't pull the list from under you.
  const landOn: View | null = mine.isSuccess && all.length > 0 ? (lists.move.length === 0 && lists.play.length > 0 ? 'play' : 'move') : null;
  useEffect(() => {
    if (landOn) setView((current) => (current === 'all' ? landOn : current));
  }, [landOn]);

  const daresPaused = usePaused('dares');
  const discoverPaused = usePaused('discover');
  const discovering = view === 'discover';
  const query = discovering ? feed : mine;
  const loading = discovering ? feed.isLoading || openQuery.isLoading : mine.isLoading || !isInitialized;
  const canTake = openDares.filter((d) => dareRole(d, user?.id) !== 'creator');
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
      sub: `${d.is_open ? 'You dared everyone' : role === 'creator' ? (daredCircle(d) ? `You dared ${daredCircle(d)} · ${name}` : `You dared ${name}`) : role === 'doer' ? `${name} dared ${daredCircle(d) ?? 'you'}` : `${name}'s dare`} · ${STATE_LABEL[dareState(d)]}`,
      href: `/dares/${d.id}`,
      lead: <Avatar name={face.name} avatarUrl={face.avatarUrl} onFire={face.onFire} size={46} />,
      words: [d.creator_full_name, d.creator_username, d.circle_name, ...(d.recipients || []).map((r) => `${r.full_name || ''} ${r.username || ''}`)].filter(Boolean).join(' '),
    };
  };

  const count = (n: number) => (mine.isSuccess ? n : null);
  const tabs: TabOption[] = [
    { key: 'move', label: 'Your move', count: count(lists.move.length), alert: lists.move.length > 0, hint: 'Dares waiting on you to answer, post proof or review', selected: view === 'move' || view === 'all', onSelect: () => setView('move') },
    { key: 'play', label: 'In play', count: count(lists.playing.length), hint: 'Running dares waiting on someone else', selected: view === 'play', onSelect: () => setView('play') },
    { key: 'done', label: 'Done', count: count(lists.doneByYou), hint: `Dares you did, and dares you sent and marked done${lists.won > 0 ? `. ₹${lists.won} earned` : ''}${lists.paid > 0 ? `. ₹${lists.paid} paid` : ''}`, selected: view === 'done', onSelect: () => setView('done') },
  ];

  // One short line: what needs you, or which way the money went once you look at Done.
  const money = [lists.won > 0 ? `₹${lists.won} earned` : null, lists.paid > 0 ? `₹${lists.paid} paid` : null].filter(Boolean).join(' · ');
  const heroLine = !mine.isSuccess
    ? 'Loading your dares…'
    : nothingYet
      ? 'One friend, one thing, one clock'
      : view === 'done' && money
        ? <b>{money}</b>
        : lists.move.length > 0
          ? <><b>{lists.move.length} {lists.move.length === 1 ? 'needs' : 'need'} you.</b> {nextLeft ? `${nextLeft} left` : 'The clock is running'}</>
          : lists.play.length > 0
            ? <><b>{lists.playing.length} in play</b>{faces.length ? ` with ${faces[0].circle ? faces[0].name : firstName(faces[0].name)}${faces.length > 1 ? ` +${faces.length - 1}` : ''}` : ''}</>
            : lists.doneByYou > 0
              ? <><b>{lists.doneByYou} done.</b> Who&apos;s next?</>
              : 'Dare one person to do one thing';

  const sendAction = daresPaused ? undefined : { label: 'Send a dare', onClick: () => setCreateOpen(true), icon: <Zap strokeWidth={0} fill="currentColor" aria-hidden="true" /> };

  // One of the lists. `brief` is a neighbour waiting to be swiped to: only enough of it to fill the screen.
  const column = (view: View, brief: boolean) => {
    // Your lists end with a few dares anyone can take; Discover starts with all of them.
    const mineNow = view === 'move' || view === 'play' || view === 'all';
    const openShown = discoverPaused || daresPaused ? [] : discovering ? openDares : mineNow ? canTake.slice(0, 3) : [];
    const shown: Dare[] = view === 'done' ? lists.history : discovering ? discover : view === 'play' ? lists.play : lists.move;
    const nothingShown = shown.length === 0;
    const firstNotDone = view === 'done' ? lists.history.findIndex((d) => dareState(d) !== 'completed') : -1;
    const some = !brief ? undefined : view === 'done' ? 12 : 3;
    return (
      <>
        {discovering && !loading && openShown.length > 0 && (
          <OpenDares dares={openShown} more={openQuery.hasNextPage ? () => void openQuery.fetchNextPage() : undefined} moreLabel={openQuery.isFetchingNextPage ? 'Loading…' : 'Show more'} />
        )}
        {discovering && !loading && openShown.length > 0 && !nothingShown && <TabLabel>Done and shared</TabLabel>}
        {discovering && discoverPaused ? (
          <PausedNote text={discoverPaused} className="m-3" />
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
          <EmptyTicket className="m-3" tone="over" icon={<WifiOff className="size-8" strokeWidth={1.9} aria-hidden="true" />} title="Dares didn't load" body="Check your connection and try again.">
            <button type="button" onClick={() => query.refetch()} className="h-12 rounded-full bg-[var(--navy)] px-6 text-[13.5px] font-extrabold text-[var(--dare)]">
              Try again
            </button>
          </EmptyTicket>
        ) : nothingShown && openShown.length > 0 ? (
          // Nothing of your own, but there's something to take: that leads, not a big empty card.
          mineNow ? <p className="border-b border-[var(--edge)] px-3 py-2.5 text-[13px] text-[var(--muted)]">{view === 'play' ? 'Nothing in play right now.' : 'Nothing waiting on you right now.'} Take one of these?</p> : null
        ) : nothingShown ? (
          <EmptyTicket className="m-3" tone="dare" animateKey={view} title={EMPTY[view].title} body={EMPTY[view].body}>
            {EMPTY[view].cta === 'create' && !daresPaused && (
              <button type="button" onClick={() => setCreateOpen(true)} className="flex h-12 items-center gap-2 rounded-full bg-[var(--navy)] px-6 text-[13.5px] font-extrabold text-[var(--dare)]">
                <Zap className="size-4" strokeWidth={0} fill="currentColor" aria-hidden="true" />
                Send a dare
              </button>
            )}
            {EMPTY[view].cta === 'discover' && !discoverPaused && (
              <button type="button" onClick={() => setView('discover')} className="flex h-12 items-center rounded-full border border-[var(--edge-btn)] px-6 text-[13.5px] font-extrabold text-[var(--ink)]">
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
                  {group.title && <TabLabel>{group.title}</TabLabel>}
                  <div className="pact-card divide-y divide-[var(--hairline)] overflow-hidden rounded-[22px]">
                    {group.items.slice(0, some).map((dare) => (
                      <DareRow key={dare.id} dare={dare} />
                    ))}
                  </div>
                </div>
              ))}
          </>
        ) : (
          (view === 'play' ? lists.playing : shown.map((dare) => ({ key: String(dare.id), dare, circle: undefined }))).slice(0, some).map((item, index) => (
            <div key={item.key} className="pact-list-item" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
              {item.circle !== undefined ? <CircleDareCard circle={item.circle} dares={item.dares} /> : <DareCard dare={item.dare} slim />}
            </div>
          ))
        )}

        {mineNow && !loading && openShown.length > 0 && <OpenDares dares={openShown} more={() => setView('discover')} moreLabel="See all in Discover" />}

        {!loading && query.hasNextPage && (
          <div className="flex justify-center py-3">
            <button
              type="button"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
              className="h-11 rounded-full border border-[var(--line)] px-6 text-[13px] font-semibold text-[var(--ink)] disabled:opacity-50"
            >
              {query.isFetchingNextPage ? 'Loading…' : discovering ? 'Load more' : 'Load older dares'}
            </button>
          </div>
        )}

        {mineNow && !loading && openShown.length === 0 && !discoverPaused && !(query.isError && nothingShown) && !(nothingShown && view === 'move') && (
          <button type="button" onClick={() => setView('discover')} className="mx-auto flex h-11 items-center px-4 text-[13px] font-extrabold underline underline-offset-4">
            See what others are daring
          </button>
        )}
      </>
    );
  };

  return (
    <main className="cp-tight min-h-screen pb-[100px] text-[var(--ink)]">
      <div className="mx-auto max-w-2xl">
        <TabTop
          tone="dare"
          title="Dares"
          label="Which dares to show"
          line={heroLine}
          busy={mine.isLoading}
          action={sendAction}
          tabs={nothingYet ? undefined : tabs}
          tools={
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
          }
        />
        {nothingYet && (
          <TabSteps
            steps={[
              { title: 'Dare', body: 'One friend, one thing, a clock on it' },
              { title: 'Proof', body: 'They post a photo or video in time' },
              { title: 'Done', body: 'Mark it done. Add a reward from ₹9' },
            ]}
          />
        )}
        {daresPaused && <PausedNote text={daresPaused} className="m-3" />}

        {discovering && (
          <div className="flex items-center border-b border-[var(--edge)]">
            <button type="button" onClick={() => setView(landOn ?? 'all')} aria-label="Back to your dares" className="flex size-11 shrink-0 items-center justify-center">
              <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
            </button>
            <h2 className="text-[16px] font-extrabold tracking-[-0.01em]">Discover</h2>
          </div>
        )}

        <section className="!m-0" aria-live="polite">
          {/* Discover opens over the three lists, so it isn't one you swipe to. */}
          <Columns keys={discovering || nothingYet ? [view] : ['move', 'play', 'done']} current={view === 'all' && !nothingYet ? 'move' : view} onChange={setView} render={column} />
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
      <TabLabel>Open to everyone</TabLabel>
      <div className="pact-card divide-y divide-[var(--hairline)] overflow-hidden rounded-[22px]">
        {dares.map((dare) => (
          <OpenDareRow key={dare.id} dare={dare} />
        ))}
        {more && (
          <button type="button" onClick={more} className="flex h-12 w-full items-center justify-center text-[13px] font-extrabold text-[var(--ink)]">
            {moreLabel}
          </button>
        )}
      </div>
    </div>
  );
}
