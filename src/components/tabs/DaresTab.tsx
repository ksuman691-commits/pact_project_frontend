'use client';

import CircleMark from '@/components/brand/CircleMark'
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useTabSearchParams } from '@/components/tabs/tabPanel';
import { Camera, Check, Zap } from 'lucide-react';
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

type Tab = 'for-you' | 'sent' | 'discover' | 'history';

const TABS: { id: Tab; label: string }[] = [
  { id: 'for-you', label: 'For you' },
  { id: 'sent', label: 'Sent' },
  { id: 'discover', label: 'Discover' },
  // Done and didn't-happen dares, newest first. (Was "History"; renamed 20 Nov.)
  { id: 'history', label: 'Done by you' },
];

const EMPTY: Record<Tab, { title: string; body: string; cta?: 'create' | 'discover' }> = {
  'for-you': { title: 'No dares waiting on you', body: 'When someone dares you, it shows up here with a clock.', cta: 'discover' },
  sent: { title: 'Nothing in play right now', body: 'Dares you sent that finished or ran out of time are in Done by you. Dare one person to do one thing, soon.', cta: 'create' },
  discover: { title: 'Nothing here yet', body: 'Dares open to everyone, and finished ones people choose to show off, appear here.', cta: 'create' },
  history: { title: 'Nothing done yet', body: 'Dares you finish, and dares you mark done for friends, land here.' },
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
  const [tab, setTab] = useState<Tab>('for-you');
  const [createOpen, setCreateOpen] = useState(false);

  // Deep links: ?tab=for-you|sent|discover|history, plus the older
  // ?tab=expired and ?status=accepted|completed links still land somewhere sensible.
  const tabParam = searchParams.get('tab');
  const statusParam = searchParams.get('status');
  const createdParam = searchParams.get('created');
  useEffect(() => {
    if (tabParam === 'for-you' || tabParam === 'sent' || tabParam === 'discover' || tabParam === 'history') setTab(tabParam);
    else if (tabParam === 'expired' || statusParam === 'completed') setTab('history');
    else if (statusParam === 'accepted') setTab('for-you');
  }, [tabParam, statusParam, createdParam]);

  // Gate on auth: on a hard reload this page mounts before the session is restored.
  const mine = useMyDares({ enabled: isInitialized && !!user });
  const feed = useDareFeed();
  const openQuery = useOpenDares({ enabled: isInitialized && !!user });
  const all: Dare[] = useMemo(() => mine.data?.pages?.flatMap((page: any) => page.data) || [], [mine.data]);
  const discover: Dare[] = useMemo(() => feed.data?.pages?.flatMap((page: any) => page.data) || [], [feed.data]);

  const openDares: Dare[] = useMemo(() => openQuery.data?.pages?.flatMap((page: any) => page.data) || [], [openQuery.data]);

  const lists = useMemo(() => {
    const forYou: Dare[] = [];
    const sent: Dare[] = [];
    const history: Dare[] = [];
    let yourMove = 0;
    let inPlay = 0;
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
      // belongs with the finished ones, not in For you with no button on it.
      const finishedForMe = dareState(dare) === 'completed' && !mineToAct;
      if (isActive(dare) && !finishedForMe) {
        ;(role === 'creator' ? sent : forYou).push(dare);
        if (mineToAct) {
          yourMove += 1;
          const dl = activeDeadline(dare);
          const at = dl ? new Date(/[Zz]|[+-]\d{2}:?\d{2}$/.test(dl.target) ? dl.target : `${dl.target}Z`).getTime() : NaN;
          if (!Number.isNaN(at) && (soonest == null || at < soonest)) soonest = at;
        } else {
          inPlay += 1;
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
    // Things you need to act on come first; then whatever runs out soonest.
    const byUrgency = (a: Dare, b: Dare) => {
      const actA = nextStep(a, dareRole(a, user?.id)) ? 0 : 1;
      const actB = nextStep(b, dareRole(b, user?.id)) ? 0 : 1;
      if (actA !== actB) return actA - actB;
      return new Date(a.respond_by).getTime() - new Date(b.respond_by).getTime();
    };
    forYou.sort(byUrgency);
    // Sent: what needs you first, then the newest dare on top, so one you just sent is
    // right there (sorting by deadline put a fresh dare with a long clock at the bottom).
    sent.sort((a, b) => {
      const actA = nextStep(a, 'creator') ? 0 : 1;
      const actB = nextStep(b, 'creator') ? 0 : 1;
      if (actA !== actB) return actA - actB;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return { forYou, sent, history, yourMove, inPlay, doneByYou, won, paid, soonest: soonest as number | null, waitingOn };
  }, [all, user?.id]);

  const youOweForYou = lists.forYou.filter((d) => nextStep(d, 'doer')).length;
  const youOweSent = lists.sent.filter((d) => nextStep(d, 'creator')).length;
  const counts: Record<Tab, number | null> = {
    'for-you': mine.isSuccess ? youOweForYou : null,
    sent: mine.isSuccess ? youOweSent : null,
    discover: null,
    history: null,
  };

  const daresPaused = usePaused('dares');
  const discoverPaused = usePaused('discover');
  const shown = tab === 'for-you' ? lists.forYou : tab === 'sent' ? lists.sent : tab === 'history' ? lists.history : discover;
  const firstNotDone = tab === 'history' ? shown.findIndex((d) => dareState(d) !== 'completed') : -1;
  const query = tab === 'discover' ? feed : mine;
  // For you ends with a few dares anyone can take; Discover starts with all of them.
  const canTake = openDares.filter((d) => dareRole(d, user?.id) !== 'creator');
  const openShown = discoverPaused || daresPaused ? [] : tab === 'discover' ? openDares : tab === 'for-you' ? canTake.slice(0, 3) : [];
  const loading = tab === 'discover' ? feed.isLoading || openQuery.isLoading : mine.isLoading || !isInitialized;
  const moveTab: Tab = lists.forYou.some((d) => nextStep(d, 'doer')) || !lists.sent.some((d) => nextStep(d, 'creator')) ? 'for-you' : 'sent';
  const playTab: Tab = lists.sent.some((d) => !nextStep(d, 'creator')) ? 'sent' : 'for-you';
  const nextLeft = lists.soonest != null ? timeLeft(new Date(lists.soonest).toISOString()) : null;
  const faces = lists.waitingOn;
  const nothingYet = mine.isSuccess && all.length === 0;

  const needYou = all.filter((d) => isActive(d) && nextStep(d, dareRole(d, user?.id)) !== null);
  const inPlay = all.filter((d) => isActive(d) && !needYou.includes(d));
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
      value: mine.isSuccess ? lists.yourMove : null,
      sub: lists.yourMove > 0 ? (nextLeft ? `Next ends in ${nextLeft}` : 'Waiting on you') : 'All clear',
      icon: <BoltBadge />,
      visual: lists.yourMove > 0 ? <span className="cp-pulse-dot mr-1 size-2.5 rounded-full bg-[#E5363B]" aria-hidden="true" /> : undefined,
      hint: 'Dares waiting on you to answer, post proof or review',
      // Only the chips below show which list is open; a zero steps back.
      quiet: mine.isSuccess && lists.yourMove === 0,
      onSelect: () => setTab(moveTab),
    },
    {
      key: 'play',
      label: 'In play',
      value: mine.isSuccess ? lists.inPlay : null,
      sub: faces.length ? `With ${firstName(faces[0].name)}${faces.length > 1 ? ` +${faces.length - 1}` : ''}` : lists.inPlay > 0 ? 'Open to all' : 'Nothing running',
      icon: <HourglassBadge />,
      // One face only: the tile's own number already shrinks the tightest of
      // the three, so a second overlapping face had no room left and its
      // wrapper's overflow-hidden was cutting it in half rather than hiding
      // it whole. "+1" in the line below still says someone else is there.
      visual: faces.length ? <TinyFace name={faces[0].name} avatarUrl={faces[0].avatarUrl} ring="var(--ink)" /> : undefined,
      hint: 'Running dares waiting on someone else',
      onSelect: () => setTab(playTab),
    },
    {
      key: 'done',
      label: 'Done by you',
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
      onSelect: () => setTab('history'),
    },
  ];

  const heroLine = !mine.isSuccess
    ? 'Loading your dares…'
    : nothingYet
      ? 'Dare one friend to do one thing. They post proof before the clock runs out.'
      : lists.yourMove > 0
        ? <><b>{lists.yourMove} {lists.yourMove === 1 ? 'dare needs' : 'dares need'} you.</b> The clock is running.</>
        : lists.inPlay > 0
          ? <><b>{lists.inPlay} in play.</b> We&apos;ll tell you the moment they move.</>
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
              suggested={{ title: needYou.length ? 'Need you now' : inPlay.length ? 'In play' : 'Your dares', items: (needYou.length ? needYou : inPlay.length ? inPlay : all).slice(0, 5).map(searchItem) }}
              empty={(q) => ({
                title: `No dare matches “${q}”`,
                body: 'Send a new one, or look for a person.',
                primary: daresPaused ? undefined : { label: 'Send a dare', run: () => setCreateOpen(true) },
                everywhere: { label: 'Search people', kind: 'people' },
              })}
            />
          </div>
        )}

        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Dare lists">
          {TABS.map((item) => {
            const selected = tab === item.id;
            const count = counts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-pressed={selected}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold transition ${
                  selected ? 'bg-[var(--dare)] text-[var(--ink)]' : 'border border-[var(--line)] text-[var(--ink-soft)]'
                }`}
              >
                {item.label}
                {count != null && count > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ink)] px-1.5 text-[11px] font-bold text-[var(--dare)]" aria-label={`${count} need you`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <section className={`${tab === 'history' ? 'space-y-2' : 'space-y-4'} px-[10px] sm:px-6`} aria-live="polite">
          {tab === 'discover' && !loading && openShown.length > 0 && (
            <OpenDares dares={openShown} more={openQuery.hasNextPage ? () => void openQuery.fetchNextPage() : undefined} moreLabel={openQuery.isFetchingNextPage ? 'Loading…' : 'Show more'} />
          )}
          {tab === 'discover' && !loading && openShown.length > 0 && shown.length > 0 && <h2 className="px-1 pt-2 text-[17px] font-extrabold tracking-[-0.02em]">Done and shared</h2>}
          {tab === 'discover' && discoverPaused ? (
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
          ) : query.isError && shown.length === 0 ? (
            <div className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] px-6 py-8 text-center">
              <p className="text-[16px] font-extrabold">Dares didn&apos;t load</p>
              <p className="mt-1 text-[14px] text-[var(--muted)]">Check your connection and try again.</p>
              <button type="button" onClick={() => query.refetch()} className="mt-4 inline-flex h-11 items-center rounded-full bg-[var(--ink)] px-6 text-[14px] font-extrabold text-[var(--dare)]">
                Try again
              </button>
            </div>
          ) : shown.length === 0 && openShown.length > 0 ? (
            // Nothing of your own, but there's something to take: that leads, not a big empty card.
            tab === 'for-you' ? <p className="px-1 text-[14px] text-[var(--muted)]">No dares waiting on you. Take one of these?</p> : null
          ) : shown.length === 0 ? (
            <div className="rounded-[22px] border border-[var(--line)] bg-[var(--card)] px-6 py-8 text-center">
              <span className="mx-auto flex justify-center">
                <CircleMark key={tab} size={72} animation="draw" />
              </span>
              <h2 className="mt-4 text-[22px] font-extrabold tracking-[-0.03em]">{EMPTY[tab].title}</h2>
              <p className="mt-2 text-[14px] leading-[1.5] text-[var(--muted)]">{EMPTY[tab].body}</p>
              {EMPTY[tab].cta === 'create' && !daresPaused && (
                <button type="button" onClick={() => setCreateOpen(true)} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-6 text-[14px] font-extrabold text-[var(--dare)]">
                  <Zap className="size-4" strokeWidth={0} fill="currentColor" aria-hidden="true" />
                  Send a dare
                </button>
              )}
              {EMPTY[tab].cta === 'discover' && (
                <button type="button" onClick={() => setTab('discover')} className="mt-5 inline-flex h-11 items-center rounded-full border-[1.5px] border-[var(--ink)] px-6 text-[14px] font-extrabold text-[var(--ink)]">
                  Browse Discover
                </button>
              )}
            </div>
          ) : tab === 'history' ? (
            // Finished dares as a compact list (about five on a screen); tap one for the proof.
            <>
              {[
                { title: null, items: firstNotDone === -1 ? shown : shown.slice(0, firstNotDone) },
                { title: "Didn't happen", items: firstNotDone === -1 ? [] : shown.slice(firstNotDone) },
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
            shown.map((dare, index) => (
              <div key={dare.id} className="pact-list-item" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
                <DareCard dare={dare} />
              </div>
            ))
          )}

          {tab === 'for-you' && !loading && openShown.length > 0 && (
            <OpenDares dares={openShown} more={canTake.length > 3 ? () => setTab('discover') : undefined} moreLabel="See all" />
          )}

          {!loading && query.hasNextPage && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="h-11 rounded-full border-[1.5px] border-[var(--line)] px-6 text-[14px] font-semibold text-[var(--ink)] disabled:opacity-50"
              >
                {query.isFetchingNextPage ? 'Loading…' : tab === 'discover' ? 'Load more' : 'Load older dares'}
              </button>
            </div>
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
