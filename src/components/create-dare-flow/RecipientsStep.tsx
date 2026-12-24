'use client';

import LogoSpinner from '@/components/LogoSpinner';
import React, { useEffect, useState } from 'react';
import { Camera, Check, Globe, Lock, UserPlus, Users, X } from 'lucide-react';
import { FlowFooter } from '@/components/flow/FlowHero';
import { useCreateDareFlow } from '@/context/CreateDareFlowContext';
import { useSearchUsers } from '@/hooks/useUserQueries';
import { useCircles } from '@/hooks/useCircles';
import { MAX_CIRCLE_DARE, MAX_DARE_RECIPIENTS, MAX_OPEN_TAKERS, type DareRecipientPick } from '@/types/createDareFlow';
import Avatar from '@/components/Avatar';
import PausedNote from '@/components/app/PausedNote';
import { usePaused } from '@/lib/appStatus';
import { shareCircle } from '@/lib/circleInvite';

type Mode = 'people' | 'circle' | 'open';

const MODE_LABEL: Record<Mode, string> = { people: 'People', circle: 'A circle', open: 'Everyone' };

export default function RecipientsStep() {
  const { draft, updateDraft, goNext } = useCreateDareFlow();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timeout);
  }, [query]);

  // People, a whole circle (every other member gets their own dare), or everyone on CirclePact.
  const [mode, setMode] = useState<Mode>(draft.open ? 'open' : draft.circle ? 'circle' : 'people');
  // Open dares show in Discover, so they pause with it.
  const discoverPaused = usePaused('discover');
  const circlesQuery = useCircles(mode === 'circle');
  const circles: any[] = (circlesQuery.data?.data || circlesQuery.data || []) as any[];
  const pickMode = (next: Mode) => {
    setMode(next);
    // Everyone is the whole choice, so nobody is left picked behind it. An open dare has no reward.
    if (next === 'open') updateDraft({ open: !discoverPaused, circle: null, recipients: [], rewardAmount: null });
    else if (next === 'people') updateDraft({ open: false, circle: null });
    else updateDraft({ open: false });
  };
  const pickCircle = (circle: any) => {
    const others = Math.max(0, (circle.member_count ?? 1) - 1);
    updateDraft({ circle: draft.circle?.id === circle.id ? null : { id: circle.id, name: circle.name, others }, recipients: [] });
  };

  const { data: results, isLoading } = useSearchUsers(debouncedQuery, 8);
  const searchResults = (results?.data || []).filter(
    (candidate: any) => !draft.recipients.some((selected) => selected.id === candidate.id)
  );

  // Each person picked gets their own dare, up to a handful.
  const full = draft.recipients.length >= MAX_DARE_RECIPIENTS;
  const addRecipient = (candidate: DareRecipientPick) => {
    if (full) return;
    updateDraft({ recipients: [...draft.recipients, candidate] });
    setQuery('');
    setDebouncedQuery('');
  };

  const removeRecipient = (id: number) => {
    updateDraft({ recipients: draft.recipients.filter((r) => r.id !== id) });
  };

  return (
    <>
    <div className="pact-step-enter flex flex-1 flex-col px-5 pt-6">
      <h2 className="text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-[var(--ink)]">Who&apos;s brave enough?</h2>
      <div className="mt-4 grid grid-cols-3 gap-1 rounded-full p-1" style={{ background: 'var(--pact-surface-2)' }} role="group" aria-label="Who to dare">
        {(['people', 'circle', 'open'] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={mode === item}
            onClick={() => pickMode(item)}
            className={`h-10 rounded-full text-[14px] font-bold transition ${mode === item ? 'bg-[var(--ink)] text-[var(--dare)]' : 'text-[var(--pact-text)]'}`}
          >
            {MODE_LABEL[item]}
          </button>
        ))}
      </div>

      {mode === 'open' ? (
        discoverPaused ? (
          <PausedNote text={discoverPaused} className="mt-4" />
        ) : (
          <div className="mt-4 rounded-[22px] border border-[var(--pact-hairline)] bg-[var(--pact-surface)] px-4 py-4">
            <p className="text-[17px] font-bold tracking-[-0.01em] text-[var(--ink)]">Open on CirclePact</p>
            <ul className="mt-3 flex flex-col gap-3 text-[14.5px] leading-[1.4] text-[var(--ink)]">
              {[
                { icon: <Globe className="size-4" strokeWidth={2.2} />, text: `Everyone sees the dare and your name. Up to ${MAX_OPEN_TAKERS} people can take it.` },
                { icon: <Camera className="size-4" strokeWidth={2.2} />, text: 'Each person sends their proof to you, and you mark it done.' },
                { icon: <Lock className="size-4" strokeWidth={2.2} />, text: 'Their proof stays between you two unless they share it.' },
              ].map((line) => (
                <li key={line.text} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--dare)] text-[var(--ink)]" aria-hidden="true">{line.icon}</span>
                  <span className="pt-1">{line.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )
      ) : mode === 'circle' ? (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-sm text-[var(--pact-text-dim)]">Everyone else in the circle gets their own dare to accept or pass.</p>
          {circlesQuery.isLoading ? (
            <div className="flex justify-center py-6">
              <LogoSpinner size={28} />
            </div>
          ) : circles.length === 0 ? (
            <p className="rounded-[20px] px-4 py-3 text-sm text-[var(--pact-text-dim)]" style={{ background: 'var(--pact-surface-2)' }}>
              You&apos;re not in a circle yet. Pick people instead.
            </p>
          ) : (
            circles.map((circle) => {
              const picked = draft.circle?.id === circle.id;
              const others = Math.max(0, (circle.member_count ?? 1) - 1);
              if (others === 0) {
                // Nobody to dare yet: say so, and offer the way out instead of a dead row.
                return (
                  <div key={circle.id} className="flex min-h-[60px] items-center gap-3 rounded-[18px] border border-[var(--pact-hairline)] bg-[var(--pact-surface)] py-2.5 pl-3.5 pr-2.5">
                    <Avatar name={circle.name} avatarUrl={circle.photo_url || circle.avatar_url} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold text-[var(--ink)]">{circle.name}</span>
                      <span className="block text-[12.5px] text-[var(--pact-text-dim)]">Only you so far, so nobody to dare</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void shareCircle('native', { id: circle.id, name: circle.name, isPrivate: circle.visibility === 'private' || Boolean(circle.is_private), purpose: circle.description })}
                      aria-label={`Invite people to ${circle.name}`}
                      className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 text-[14px] font-bold text-[var(--dare)] transition active:scale-95"
                    >
                      <UserPlus className="size-4" strokeWidth={2.4} aria-hidden="true" />
                      Invite
                    </button>
                  </div>
                );
              }
              const tooBig = others > MAX_CIRCLE_DARE;
              return (
                <button
                  key={circle.id}
                  type="button"
                  disabled={tooBig}
                  aria-pressed={picked}
                  onClick={() => pickCircle(circle)}
                  className="flex min-h-[60px] items-center gap-3 rounded-[18px] border px-3.5 text-left transition active:scale-[0.99] disabled:opacity-50"
                  style={picked ? { background: 'var(--ink)', borderColor: 'var(--ink)', color: 'white', boxShadow: '0 0 0 2px var(--dare)' } : { background: 'var(--pact-surface)', borderColor: 'var(--pact-hairline)' }}
                >
                  <Avatar name={circle.name} avatarUrl={circle.photo_url || circle.avatar_url} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold">{circle.name}</span>
                    <span className="block text-[12.5px]" style={{ color: picked ? '#C9C8CF' : 'var(--pact-text-dim)' }}>
                      {tooBig ? `More than ${MAX_CIRCLE_DARE} people. Pick a few instead.` : `${others} ${others === 1 ? 'person' : 'people'} will be dared`}
                    </span>
                  </span>
                  {picked && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--dare)] text-[var(--ink)]">
                      <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      ) : (
      <>
      <p className="mt-2 flex items-center gap-2 text-sm text-[var(--pact-text-dim)]">
        <Users className="h-4 w-4" aria-hidden="true" />
        {draft.recipients.length > 1 ? `${draft.recipients.length} people. Each gets their own dare.` : `Pick up to ${MAX_DARE_RECIPIENTS}. Each gets their own dare.`}
      </p>

      {draft.recipients.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {draft.recipients.map((recipient) => (
            <div key={recipient.id} className="flex items-center gap-2 rounded-full bg-[var(--ink)] py-1 pl-1 pr-1.5 text-white">
              <span className="flex rounded-full" style={{ boxShadow: '0 0 0 2px var(--dare)' }}>
                <Avatar name={recipient.full_name || recipient.username} avatarUrl={recipient.avatar_url} size={28} />
              </span>
              <span className="text-[14px] font-semibold">{(recipient.full_name || recipient.username).split(' ')[0]}</span>
              <button type="button" onClick={() => removeRecipient(recipient.id)} aria-label={`Remove ${recipient.full_name || recipient.username}`} className="cp-hit relative flex h-7 w-7 items-center justify-center rounded-full text-[var(--dare)]">
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative mt-4">
        {full ? (
          <p className="rounded-[20px] px-4 py-3 text-sm text-[var(--pact-text-dim)]" style={{ background: 'var(--pact-surface-2)' }}>
            That&apos;s {MAX_DARE_RECIPIENTS}. Remove someone to add another.
          </p>
        ) : (
        <input
          autoFocus={draft.recipients.length === 0}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={draft.recipients.length ? 'Add another person' : 'Search by name or username'}
          className="w-full rounded-[28px] border border-[var(--pact-hairline)] bg-[var(--pact-surface)] px-4 py-2.5 text-[var(--pact-text)] placeholder:text-[var(--pact-text-faint)] focus:outline-none focus:border-[var(--ink)]"
        />
        )}

        {query.trim().length > 0 && (
          <div
            className="absolute left-0 right-0 z-10 mt-1 max-h-56 overflow-y-auto rounded-[20px]"
            style={{ background: 'var(--pact-surface)', border: '1px solid var(--pact-hairline)', boxShadow: '0 12px 28px var(--pact-shadow-violet)' }}
          >
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <LogoSpinner size={28} />
              </div>
            ) : searchResults.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-[var(--pact-text-faint)]">
                <p className="text-[var(--muted)] text-sm">No users found</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--pact-hairline)]">
                {searchResults.map((candidate: any) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() =>
                      addRecipient({
                        id: candidate.id,
                        username: candidate.username,
                        full_name: candidate.full_name,
                        avatar_url: candidate.avatar_url,
                      })
                    }
                    className="flex w-full items-center gap-3 p-3 text-left transition hover:bg-[var(--pact-surface-2)]"
                  >
                <Avatar name={candidate.full_name || candidate.username} avatarUrl={candidate.avatar_url} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--pact-text)]">{candidate.full_name || candidate.username}</p>
                      <p className="truncate text-xs text-[var(--pact-text-faint)]">@{candidate.username}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      </>
      )}

    </div>
    <FlowFooter>
        <button
          type="button"
          onClick={goNext}
          disabled={draft.recipients.length === 0 && !draft.circle && !draft.open}
          className="h-[54px] w-full rounded-full bg-[var(--ink)] text-[16px] font-bold text-[var(--dare)] transition active:scale-[0.98] disabled:opacity-40"
        >
          {draft.open ? 'Next: dare everyone' : draft.circle ? `Next: dare ${draft.circle.name}` : mode === 'circle' && draft.recipients.length === 0 ? 'Pick a circle' : draft.recipients.length === 0 ? 'Pick someone' : draft.recipients.length === 1 ? `Next: dare ${(draft.recipients[0].full_name || draft.recipients[0].username).split(' ')[0]}` : `Next: dare ${draft.recipients.length} people`}
        </button>
    </FlowFooter>
    </>
  );
}
