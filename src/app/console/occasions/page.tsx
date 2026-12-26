'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import ConsoleFrame, { useConsoleMember } from '@/components/console/ConsoleFrame';
import NotYours from '@/components/console/NotYours';
import { PageHeader, Pill, RED, shortDate } from '@/components/console/ui';
import { consoleApi, errorText, type Occasion, type OccasionBody } from '@/lib/console/api';

const EMPTY: OccasionBody = { title: '', prompt: '', examples: [], topic: '', opens_on: '', closes_on: '', pact_start: null, pact_days: null };

const today = () => new Date().toISOString().slice(0, 10);

function windowLine(o: Occasion): string {
  const t = today();
  const when = `${shortDate(o.opens_on)} – ${shortDate(o.closes_on)}`;
  if (o.status !== 'live') return `Draft · ${when}`;
  if (t < o.opens_on) return `Live from ${shortDate(o.opens_on)} · ${when}`;
  if (t > o.closes_on) return `Over · ${when}`;
  return `Showing now · ${when}`;
}

const input = 'mt-1.5 w-full rounded-[12px] border border-[var(--hairline)] bg-white px-3 py-2.5 text-[13px] outline-none focus:border-[var(--edge)]';

function Editor({ start, onClose, onSaved }: { start: Occasion | null; onClose: () => void; onSaved: () => void }) {
  const [body, setBody] = useState<OccasionBody>(() => (start ? { ...start } : EMPTY));
  const [examples, setExamples] = useState(() => (start?.examples ?? []).join('\n'));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof OccasionBody>(key: K, value: OccasionBody[K]) => setBody((b) => ({ ...b, [key]: value }));
  const ready = body.title.trim().length >= 2 && body.prompt.trim().length >= 4 && body.topic.trim() && body.opens_on && body.closes_on;

  const save = async () => {
    setBusy(true);
    const payload = { ...body, examples: examples.split('\n').map((e) => e.trim()).filter(Boolean).slice(0, 8), pact_start: body.pact_start || null, pact_days: body.pact_days || null };
    try {
      if (start) await consoleApi.editOccasion(start.id, payload);
      else await consoleApi.addOccasion(payload);
      toast.success(start ? 'Saved' : 'Starter added as a draft');
      onSaved();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(23,24,29,.45)] p-4" role="dialog" aria-modal="true" aria-labelledby="occasion-title">
      <div className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-[22px] bg-[var(--paper)] p-6 shadow-[0_20px_60px_rgba(0,0,0,.3)]">
        <h2 id="occasion-title" className="text-[19px] font-bold tracking-[-0.015em]">{start ? `Edit “${start.title}”` : 'New starter'}</h2>
        <p className="mt-1 text-[13px] text-[var(--muted)]">People see it at the top of New pact while it’s open. They write their own pact; this gives the dates and the topic.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[12.5px] font-bold">Occasion</span>
            <input className={input} value={body.title} maxLength={80} placeholder="New Year" onChange={(e) => set('title', e.target.value)} />
          </label>
          <label className="block">
            <span className="text-[12.5px] font-bold">Topic</span>
            <input className={input} value={body.topic} maxLength={40} placeholder="january2027" onChange={(e) => set('topic', e.target.value)} />
          </label>
        </div>
        <label className="mt-3 block">
          <span className="text-[12.5px] font-bold">Prompt</span>
          <input className={input} value={body.prompt} maxLength={140} placeholder="What will you show up for in January?" onChange={(e) => set('prompt', e.target.value)} />
        </label>
        <label className="mt-3 block">
          <span className="text-[12.5px] font-bold">Examples, one per line (up to 8)</span>
          <textarea className={`${input} resize-none`} rows={4} value={examples} onChange={(e) => setExamples(e.target.value)} placeholder={'Finish a course\nCall my parents daily\nShip my MVP'} />
          <span className="mt-1 block text-[12px] text-[var(--muted)]">Mix very different parts of life. CirclePact isn’t only for fitness.</span>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[12.5px] font-bold">Shows from</span>
            <input type="date" className={input} value={body.opens_on} onChange={(e) => set('opens_on', e.target.value)} />
          </label>
          <label className="block">
            <span className="text-[12.5px] font-bold">Until</span>
            <input type="date" className={input} value={body.closes_on} onChange={(e) => set('closes_on', e.target.value)} />
          </label>
          <label className="block">
            <span className="text-[12.5px] font-bold">Pacts start on (optional)</span>
            <input type="date" className={input} value={body.pact_start ?? ''} onChange={(e) => set('pact_start', e.target.value || null)} />
          </label>
          <label className="block">
            <span className="text-[12.5px] font-bold">Days (optional)</span>
            <input type="number" min={1} max={365} className={input} value={body.pact_days ?? ''} onChange={(e) => set('pact_days', e.target.value ? Number(e.target.value) : null)} />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-11 rounded-full border border-[var(--hairline)] bg-white px-4 text-[13px] font-bold">
            Cancel
          </button>
          <button type="button" disabled={!ready || busy} onClick={() => void save()} className="h-11 rounded-full bg-[var(--navy)] px-4 text-[13px] font-bold text-white disabled:opacity-40">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Occasions() {
  const member = useConsoleMember();
  const [rows, setRows] = useState<Occasion[] | null>(null);
  const [editing, setEditing] = useState<Occasion | 'new' | null>(null);
  const allowed = member?.role === 'owner' || member?.role === 'staff' || member?.role === 'creator';
  const canPublish = member?.role === 'owner' || member?.role === 'staff';

  const load = useCallback(async () => {
    if (!allowed) return;
    try {
      setRows(await consoleApi.occasions());
    } catch (error) {
      toast.error(errorText(error, "Couldn't load starters. Try again."));
    }
  }, [allowed]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!member) return null;
  if (!allowed) return <NotYours />;

  const act = async (o: Occasion, what: 'live' | 'draft' | 'delete') => {
    try {
      if (what === 'delete') await consoleApi.deleteOccasion(o.id);
      else await consoleApi.occasionStatus(o.id, what);
      toast.success(what === 'live' ? `“${o.title}” is on` : what === 'draft' ? `“${o.title}” is off` : 'Deleted');
      void load();
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  return (
    <>
      <PageHeader
        title="Occasions"
        sub="Pact starters for festivals and new beginnings. Shown at the top of New pact while open; people choose their own pact."
        right={
          <button type="button" onClick={() => setEditing('new')} className="h-11 rounded-full bg-[var(--navy)] px-4 text-[13px] font-bold text-white">
            New starter
          </button>
        }
      />
      {rows === null ? (
        <div className="mt-5 h-[240px] animate-pulse rounded-[18px] bg-[var(--card)]" aria-busy="true" />
      ) : rows.length === 0 ? (
        <div className="mt-5 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] px-5 py-8 text-center text-[13px] text-[var(--muted)]">No starters yet.</div>
      ) : (
        <ul className="mt-5 grid gap-3">
          {rows.map((o) => (
            <li key={o.id} className="rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-[14.5px]">{o.title}</b>
                    {o.status === 'live' ? <Pill bg="#2E7D5B">Live</Pill> : <Pill bg="#ECEEF2" fg="#5F6572">Draft</Pill>}
                    <span className="text-[12.5px] text-[var(--muted)]">{windowLine(o)}</span>
                  </div>
                  <p className="mt-1 text-[13.5px] font-semibold">{o.prompt}</p>
                  <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">
                    #{o.topic}
                    {o.pact_start ? ` · starts ${shortDate(o.pact_start)}` : ''}
                    {o.pact_days ? ` · ${o.pact_days} days` : ''}
                    {o.examples.length ? ` · ${o.examples.join(', ')}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(o.status === 'draft' || canPublish) && (
                    <button type="button" onClick={() => setEditing(o)} className="h-9 rounded-full border border-[var(--hairline)] bg-white px-3.5 text-[12.5px] font-bold">
                      Edit
                    </button>
                  )}
                  {canPublish && (
                    <button
                      type="button"
                      onClick={() => void act(o, o.status === 'live' ? 'draft' : 'live')}
                      className="h-9 rounded-full px-3.5 text-[12.5px] font-bold text-white"
                      style={{ background: o.status === 'live' ? '#5F6572' : 'var(--navy)' }}
                    >
                      {o.status === 'live' ? 'Turn off' : 'Turn on'}
                    </button>
                  )}
                  {canPublish && o.status === 'draft' && (
                    <button type="button" onClick={() => void act(o, 'delete')} className="h-9 rounded-full px-3 text-[12.5px] font-bold" style={{ color: RED }}>
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!canPublish && <p className="mt-3 text-[12.5px] text-[var(--muted)]">You can add and edit drafts. Staff turn them on.</p>}
      {editing && (
        <Editor
          start={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </>
  );
}

export default function OccasionsPage() {
  return (
    <ConsoleFrame>
      <Occasions />
    </ConsoleFrame>
  );
}
