'use client';

import React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { toastUndo } from '@/lib/toastUndo';
import api, { blockService, suggestionService } from '@/services/api';
import ProfilePhoto from '@/components/profile/ProfilePhoto';
import { SettingsButton, SettingsGroup, SettingsInfo, SettingsSwitch } from '@/components/profile/SettingsGroup';

type Choices = { ads_sharing: boolean; ai_training: boolean };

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
    <>
      <SettingsGroup title="Privacy choices" note={<>Details in our <Link href="/privacy" className="font-semibold underline">Privacy Policy</Link>.</>}>
        {rows.map((row) => {
          const value = data?.[row.key];
          return (
            <SettingsSwitch
              key={row.key}
              title={row.title}
              sub={value === undefined ? '' : value ? row.on : row.off}
              on={value}
              busy={save.isPending}
              onToggle={() => save.mutate({ [row.key]: !value })}
            />
          );
        })}
      </SettingsGroup>
      <SuggestionChoices />
      <BlockedPeople />
    </>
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
    onMutate: () => qc.getQueryData<SuggestionsProfile>(['me', 'suggestions-profile']),
    onSuccess: (fresh, body, before) => {
      qc.setQueryData(['me', 'suggestions-profile'], fresh);
      qc.invalidateQueries({ queryKey: ['suggestions'] });
      // The switch shows its own answer; a changed line gets a way back.
      if (before && before.show_up_goal !== body.show_up_goal) toastUndo('Saved', () => save.mutate(before));
    },
    onError: () => toast.error('Could not save. Try again.'),
  });
  const personal = data?.personalised_suggestions;
  const goalValue = goal ?? data?.show_up_goal ?? '';

  const goalChanged = goal !== null && goal.trim() !== (data?.show_up_goal ?? '');

  return (
    <SettingsGroup title="Suggestions">
      <SettingsSwitch
        title="Personalised suggestions"
        sub={personal === undefined ? '' : personal
          ? 'On: pacts are suggested from the people you follow and what you do on CirclePact.'
          : 'Off: suggestions use topics and occasions only, not the people you know.'}
        on={personal}
        busy={save.isPending}
        onToggle={() => data && save.mutate({ show_up_goal: data.show_up_goal, personalised_suggestions: !personal })}
      />
      <form
        className="px-4 py-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (data && goalChanged) save.mutate({ show_up_goal: goalValue.trim() || null, personalised_suggestions: data.personalised_suggestions }, { onSuccess: () => setGoal(null) });
        }}
      >
        <label htmlFor="show-up-goal" className="block text-[13.5px] font-bold leading-snug text-[var(--ink)]">What you want to show up for</label>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">Private. Only used to suggest pacts to you.</span>
        <div className="mt-2.5 flex h-12 items-center rounded-[14px] bg-white pr-1 focus-within:shadow-[inset_0_0_0_2px_var(--navy)]" style={{ border: '0.5px solid var(--hairline)' }}>
          <input
            id="show-up-goal"
            value={goalValue}
            onChange={(e) => setGoal(e.target.value.slice(0, 160))}
            placeholder="Finish my thesis, learn Tamil"
            enterKeyHint="done"
            className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[16px] text-[var(--ink)] !outline-none placeholder:text-[#7A7C83]"
          />
          {goalChanged && (
            <button type="submit" disabled={!data || save.isPending} className="h-10 shrink-0 rounded-[11px] bg-[var(--navy)] px-4 text-[13px] font-bold text-white disabled:opacity-60">
              {save.isPending ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </form>
    </SettingsGroup>
  );
}


/** Edit profile → Blocked people: unblock any time. */
function BlockedPeople() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['me', 'blocks'], queryFn: () => blockService.list() });
  const unblock = useMutation({
    mutationFn: (id: number) => blockService.unblock(id),
    onSuccess: (_done, id) => {
      qc.invalidateQueries({ queryKey: ['me', 'blocks'] });
      toastUndo('Unblocked', () => void blockService.block(id).then(() => qc.invalidateQueries({ queryKey: ['me', 'blocks'] })).catch(() => toast.error('Could not block them again.')));
    },
    onError: () => toast.error('Could not unblock. Try again.'),
  });
  const [open, setOpen] = React.useState(false);
  const people = data || [];
  return (
    <SettingsGroup>
      {people.length === 0 ? (
        <SettingsInfo icon={<Ban />} title="Blocked people" sub="Block someone from their profile or a chat message." value={data ? 'None' : undefined} />
      ) : (
        <SettingsButton
          icon={<Ban />}
          title="Blocked people"
          expanded={open}
          onClick={() => setOpen(!open)}
          value={
            <span className="flex items-center gap-1.5">
              {people.length}
              <ChevronDown className="-mr-1 size-5" style={{ transform: open ? 'rotate(180deg)' : undefined }} aria-hidden="true" />
            </span>
          }
        />
      )}
      {open && people.map((p) => (
        <div key={p.id} className="flex min-h-[62px] items-center gap-3 px-4 py-2.5">
          <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-[12.5px] font-extrabold text-[var(--navy)]" style={{ background: 'var(--pacts-bg)' }}>
            <ProfilePhoto name={p.name} url={p.avatar_url} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-bold leading-snug text-[var(--ink)]">{p.name}</span>
            {p.username && <span className="block truncate text-[12.5px] leading-snug text-[var(--muted)]">@{p.username}</span>}
          </span>
          <button type="button" disabled={unblock.isPending} onClick={() => unblock.mutate(p.id)} aria-label={`Unblock ${p.name}`} className="h-10 shrink-0 rounded-full border border-[var(--hairline)] px-4 text-[12.5px] font-bold text-[var(--ink)] disabled:opacity-60">
            Unblock
          </button>
        </div>
      ))}
    </SettingsGroup>
  );
}
