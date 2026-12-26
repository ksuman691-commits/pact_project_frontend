'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import ConsoleFrame, { useConsoleMember } from '@/components/console/ConsoleFrame';
import NotYours from '@/components/console/NotYours';
import { PageHeader, Pill, shortDate } from '@/components/console/ui';
import { consoleApi, errorText, type ConsoleCircle } from '@/lib/console/api';

function Circles() {
  const member = useConsoleMember();
  const [q, setQ] = useState('');
  const [onlyOfficial, setOnlyOfficial] = useState(false);
  const [rows, setRows] = useState<ConsoleCircle[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const allowed = member?.role === 'owner' || member?.role === 'staff' || member?.role === 'moderator';
  const canMark = member?.role === 'owner' || member?.role === 'staff';

  const load = useCallback(async () => {
    if (!allowed) return;
    try {
      setRows(await consoleApi.circles(q.trim(), onlyOfficial));
    } catch (error) {
      toast.error(errorText(error, "Couldn't load circles. Try again."));
    }
  }, [allowed, q, onlyOfficial]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (!member) return null;
  if (!allowed) return <NotYours />;

  const toggle = async (c: ConsoleCircle) => {
    setBusy(c.id);
    try {
      const updated = await consoleApi.setOfficial(c.id, !c.is_official);
      setRows((prev) => prev?.map((r) => (r.id === c.id ? updated : r)) ?? prev);
      toast.success(updated.is_official ? `“${c.name}” is run by CirclePact` : `“${c.name}” is a people’s circle again`);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Circles"
        sub="Mark launch circles as run by CirclePact. They get a badge and big-circle mode: rings only from people you follow, no new-pact notifications, Monday summary only if members turn it on, top 10 on the leaderboard. Circles with 50+ members are big anyway."
      />
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or id"
          className="h-11 w-full max-w-[320px] rounded-full border border-[var(--hairline)] bg-white px-4 text-[13px] outline-none focus:border-[var(--edge-btn)]"
        />
        <button
          type="button"
          aria-pressed={onlyOfficial}
          onClick={() => setOnlyOfficial((v) => !v)}
          className={`h-11 rounded-full px-4 text-[13px] font-bold ${onlyOfficial ? 'bg-[var(--navy)] text-white' : 'border border-[var(--hairline)] bg-white'}`}
        >
          Run by CirclePact
        </button>
      </div>
      {rows === null ? (
        <div className="mt-4 h-[240px] animate-pulse rounded-[18px] bg-[var(--card)]" aria-busy="true" />
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] px-5 py-8 text-center text-[13px] text-[var(--muted)]">No circles found.</div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-[18px] border border-[var(--hairline)] bg-[var(--card)]">
          <table className="w-full min-w-[560px] border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FA] text-left text-[12px] font-semibold text-[var(--muted)]">
                <th className="px-3.5 py-2.5">Circle</th>
                <th className="px-3.5 py-2.5">Members</th>
                <th className="px-3.5 py-2.5">Mode</th>
                <th className="px-3.5 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-[#E3E6EB]">
                  <td className="px-3.5 py-3">
                    <b>{c.name}</b>
                    <span className="block text-[12.5px] text-[var(--muted)]">
                      #{c.id} · {c.visibility === 'private' ? 'Private' : 'Public'}
                      {c.owner?.username ? ` · by @${c.owner.username}` : ''} · {shortDate(c.created_at)}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 font-bold tabular-nums">{c.member_count.toLocaleString('en-IN')}</td>
                  <td className="px-3.5 py-3">
                    <span className="flex flex-wrap gap-1">
                      {c.is_official && <Pill bg="#20232B">CirclePact</Pill>}
                      {c.is_big ? <Pill bg="var(--navy)">Big</Pill> : <Pill bg="#ECEEF2" fg="#5F6572">Friends</Pill>}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {canMark && (
                      <button
                        type="button"
                        disabled={busy === c.id}
                        onClick={() => void toggle(c)}
                        className="h-9 rounded-full border border-[var(--hairline)] bg-white px-3.5 text-[12.5px] font-bold disabled:opacity-40"
                      >
                        {c.is_official ? 'Unmark' : 'Mark as ours'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canMark && <p className="mt-2 text-[12px] text-[#8A8C93]">Marking asks for your code and goes in the activity log.</p>}
    </>
  );
}

export default function CirclesPage() {
  return (
    <ConsoleFrame>
      <Circles />
    </ConsoleFrame>
  );
}
