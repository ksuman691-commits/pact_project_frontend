'use client';

import React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api, { blockService, suggestionService } from '@/services/api';

const INK = '#17181D';
const MUTED = '#5A5C63';
const LINE = '#DCD3C1';
const NAVY = '#1F3A93';

type Choices = { ads_sharing: boolean; ai_training: boolean };

function Switch({ on }: { on: boolean }) {
  return (
    <span className="relative h-7 w-12 shrink-0 rounded-full transition-colors" style={{ background: on ? NAVY : '#CFC7B6' }}>
      <span className="absolute top-0.5 size-6 rounded-full bg-white shadow transition-[left]" style={{ left: on ? 22 : 2 }} />
    </span>
  );
}

/** Edit profile → Privacy choices. Both are opt-in and off by default. */
export default function PrivacyChoices() {
  const qc = useQueryClient();
  const { data } = useQuery<Choices>({
    queryKey: ['me', 'privacy'],
    queryFn: async () => (await api.get('/api/users/me/privacy')).data,
  });
  const save = useMutation({
    mutationFn: async (patch: Partial<Choices>) => (await api.put('/api/users/me/privacy', patch)).data as Choices,
    onMutate: async (patch) => {
      const before = qc.getQueryData<Choices>(['me', 'privacy']);
      if (before) qc.setQueryData(['me', 'privacy'], { ...before, ...patch });
      return { before };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.before) qc.setQueryData(['me', 'privacy'], ctx.before);
      toast.error('Could not save. Try again.');
    },
    onSuccess: (fresh) => qc.setQueryData(['me', 'privacy'], fresh),
  });

  const rows: { key: keyof Choices; title: string; on: string; off: string }[] = [
    {
      key: 'ads_sharing',
      title: 'Share my data with advertising partners',
      on: 'On: partners may use your profile and activity to show you ads.',
      off: 'Off: nothing is shared with advertisers.',
    },
    {
      key: 'ai_training',
      title: 'Use my posts to improve AI',
      on: 'On: your posts may help train AI that improves CirclePact.',
      off: 'Off: your posts won’t be used to train AI from now on.',
    },
  ];

  return (
    <section className="mt-6">
      <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wide" style={{ color: MUTED }}>Privacy choices</h2>
      <div className="overflow-hidden rounded-[18px]" style={{ background: 'var(--card)', border: `1px solid ${LINE}` }}>
        {rows.map((row, i) => {
          const value = data?.[row.key];
          return (
            <button
              key={row.key}
              type="button"
              role="switch"
              aria-checked={!!value}
              disabled={value === undefined || save.isPending}
              onClick={() => save.mutate({ [row.key]: !value })}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left disabled:opacity-60"
              style={i ? { borderTop: `1px solid ${LINE}` } : undefined}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold" style={{ color: INK }}>{row.title}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug" style={{ color: MUTED }}>
                  {value === undefined ? ' ' : value ? row.on : row.off}
                </span>
              </span>
              <Switch on={!!value} />
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-[12px]" style={{ color: MUTED }}>
        Details in our <Link href="/privacy" className="font-semibold underline">Privacy Policy</Link>.
      </p>
      <SuggestionChoices />
      <BlockedPeople />
    </section>
  );
}

type SuggestionsProfile = { show_up_goal: string | null; personalised_suggestions: boolean };

/** Suggestions: the private "what I want to show up for" line and Personalised suggestions. */
function SuggestionChoices() {
  const qc = useQueryClient();
  const { data } = useQuery<SuggestionsProfile>({ queryKey: ['me', 'suggestions-profile'], queryFn: () => suggestionService.getProfile() });
  const [goal, setGoal] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: SuggestionsProfile) => suggestionService.saveProfile(body),
    onSuccess: (fresh) => {
      qc.setQueryData(['me', 'suggestions-profile'], fresh);
      qc.invalidateQueries({ queryKey: ['suggestions'] });
      toast.success('Saved');
    },
    onError: () => toast.error('Could not save. Try again.'),
  });
  const personal = data?.personalised_suggestions;
  const goalValue = goal ?? data?.show_up_goal ?? '';

  return (
    <div className="mt-6">
      <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wide" style={{ color: MUTED }}>Suggestions</h2>
      <div className="overflow-hidden rounded-[18px]" style={{ background: 'var(--card)', border: `1px solid ${LINE}` }}>
        <button
          type="button"
          role="switch"
          aria-checked={!!personal}
          disabled={personal === undefined || save.isPending}
          onClick={() => data && save.mutate({ show_up_goal: data.show_up_goal, personalised_suggestions: !personal })}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left disabled:opacity-60"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold" style={{ color: INK }}>Personalised suggestions</span>
            <span className="mt-0.5 block text-[12.5px] leading-snug" style={{ color: MUTED }}>
              {personal === undefined ? ' ' : personal
                ? 'On: pacts are suggested from the people you follow and what you do on CirclePact.'
                : 'Off: suggestions use topics and occasions only, not the people you know.'}
            </span>
          </span>
          <Switch on={!!personal} />
        </button>
        <form
          className="px-4 py-3.5"
          style={{ borderTop: `1px solid ${LINE}` }}
          onSubmit={(e) => {
            e.preventDefault();
            if (data) save.mutate({ show_up_goal: goalValue.trim() || null, personalised_suggestions: data.personalised_suggestions });
          }}
        >
          <label htmlFor="show-up-goal" className="block text-[15px] font-bold" style={{ color: INK }}>What you want to show up for</label>
          <span className="mt-0.5 block text-[12.5px] leading-snug" style={{ color: MUTED }}>Private. Only used to suggest pacts to you.</span>
          <div className="mt-2 flex gap-2">
            <input
              id="show-up-goal"
              value={goalValue}
              onChange={(e) => setGoal(e.target.value.slice(0, 160))}
              placeholder="Finish my thesis, learn Tamil, ship my app…"
              className="h-11 min-w-0 flex-1 rounded-2xl border bg-white px-3.5 text-[15px]"
              style={{ borderColor: LINE }}
            />
            <button type="submit" disabled={!data || save.isPending} className="h-11 shrink-0 rounded-full px-4 text-[14px] font-bold text-white disabled:opacity-60" style={{ background: NAVY }}>
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


/** Edit profile → Blocked people: unblock any time. */
function BlockedPeople() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['me', 'blocks'], queryFn: () => blockService.list() });
  const unblock = useMutation({
    mutationFn: (id: number) => blockService.unblock(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['me', 'blocks'] });
      toast.success('Unblocked');
    },
    onError: () => toast.error('Could not unblock. Try again.'),
  });
  const people = data || [];
  return (
    <div className="mt-6">
      <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wide" style={{ color: MUTED }}>Blocked people</h2>
      <div className="overflow-hidden rounded-[18px]" style={{ background: 'var(--card)', border: `1px solid ${LINE}` }}>
        {people.length === 0 ? (
          <p className="px-4 py-3.5 text-[13.5px]" style={{ color: MUTED }}>Nobody. Block someone from their profile or from a chat message.</p>
        ) : (
          people.map((p, i) => (
            <div key={p.id} className="flex min-h-[56px] items-center gap-3 px-4" style={i ? { borderTop: `1px solid ${LINE}` } : undefined}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold" style={{ color: INK }}>{p.name}</span>
                {p.username && <span className="block text-[12.5px]" style={{ color: MUTED }}>@{p.username}</span>}
              </span>
              <button type="button" disabled={unblock.isPending} onClick={() => unblock.mutate(p.id)} className="h-9 rounded-full px-3.5 text-[13px] font-bold disabled:opacity-60" style={{ border: `1px solid ${LINE}`, color: INK }}>
                Unblock
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
