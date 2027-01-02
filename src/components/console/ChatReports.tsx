'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { consoleApi, errorText, type ChatReportItem, type DareMessageReportItem } from '@/lib/console/api';
import { ago, RED } from '@/components/console/ui';

type Status = 'open' | 'dismissed' | 'removed';
/** From a pact's chat, or from the messages between two people on a dare. Their ids are counted apart. */
type Item = ChatReportItem | DareMessageReportItem;
const onDare = (item: Item): item is DareMessageReportItem => 'dare_id' in item;
const keyOf = (item: Item) => `${onDare(item) ? 'dare' : 'pact'}-${item.message_id}`;
const titleOf = (item: Item) => (onDare(item) ? item.dare_title ?? 'a dare' : item.pact_title ?? 'a pact');

const REASON: Record<string, string> = {
  self_harm: 'Self-harm',
  sexual: 'Sexual',
  hate: 'Hate',
  harassment: 'Harassment',
  spam: 'Spam',
  other: 'Other',
};

const URGENT = new Set(['self_harm', 'sexual', 'hate', 'harassment']);

function reasons(item: Item): string {
  const list = Object.entries(item.reasons)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${REASON[k] ?? k}${n > 1 ? ` ×${n}` : ''}`);
  return list.join(', ') || '–';
}

const who = (item: Item) => (item.author?.username ? `@${item.author.username}` : 'someone');
const roomLabel = (room: string) => (room === 'watchers' ? 'watchers’ room' : 'pact chat');

function Detail({ item, status, onDone }: { item: Item; status: Status; onDone: () => void }) {
  const [busy, setBusy] = useState<'dismiss' | 'remove' | null>(null);
  const [alsoRemove, setAlsoRemove] = useState(false);
  const dare = onDare(item);

  const act = async (what: 'dismiss' | 'remove') => {
    setBusy(what);
    try {
      if (dare) await (what === 'dismiss' ? consoleApi.dismissDareMessage(item.message_id) : consoleApi.removeDareMessage(item.message_id));
      else if (what === 'dismiss') await consoleApi.dismissChat(item.message_id);
      else await consoleApi.removeChat(item.message_id, alsoRemove);
      toast.success(
        what === 'dismiss'
          ? 'Reports dismissed. The message shows again.'
          : alsoRemove
            ? `Message removed and ${who(item)} is out of this chat`
            : 'Message removed',
      );
      onDone();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <aside className="w-full rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] p-[18px] lg:w-[360px] lg:shrink-0">
      <div className="text-[12px] text-[var(--muted)]">
        In “{titleOf(item)}” · {dare ? 'between the two people on this dare' : roomLabel(item.room)}
      </div>

      {item.context.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {item.context.map((m) => (
            <div key={m.id} className="rounded-[12px] bg-white px-3 py-2 text-[12.5px] leading-[1.45] text-[var(--muted)]">
              <b className="text-[var(--ink)]">{m.username ? `@${m.username}` : 'someone'}</b> {m.body || <i>message gone</i>}
            </div>
          ))}
        </div>
      )}
      <div className="mt-1.5 rounded-[12px] border-2 p-3 text-[13px] leading-[1.45]" style={{ borderColor: RED, background: '#FFF4F2' }}>
        <div className="text-[12px] text-[var(--muted)]">
          <b className="text-[var(--ink)]">{who(item)}</b> · {ago(item.sent_at)}
          {!dare && item.kind === 'question' ? ' · question' : ''}
          {!dare && item.hidden ? ' · hidden for now' : ''}{dare && item.deleted_by_writer ? ' · deleted by its writer since' : ''}
        </div>
        <div className="mt-0.5 whitespace-pre-wrap break-words">{item.deleted_by_writer && !dare ? <i>They deleted it themselves.</i> : item.body}</div>
      </div>

      <div className="mt-3 text-[12.5px] leading-[1.55]">
        <b>
          {item.reports} {item.reports === 1 ? 'report' : 'reports'}: {reasons(item)}
        </b>
        {item.author && (
          <p className="mt-0.5 text-[var(--muted)]">
            {item.author_reported_messages > 1 ? `${item.author_reported_messages} of ${who(item)}’s messages have been reported. ` : ''}
            <Link href={`/console/users/${item.author.id}`} className="font-bold text-[var(--ink)] underline">
              Open {who(item)}
            </Link>
          </p>
        )}
      </div>

      {status === 'open' && (
        <>
          {!dare && <label className="mt-4 flex items-start gap-2 text-[12.5px] leading-[1.45]">
            <input type="checkbox" checked={alsoRemove} onChange={(e) => setAlsoRemove(e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>
              Also take {who(item)} out of this chat
              <span className="block text-[12px] text-[var(--muted)]">They stay in the pact. Not possible for the pact’s creator.</span>
            </span>
          </label>}
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy != null} onClick={() => void act('dismiss')} className="h-11 rounded-full border border-[var(--hairline)] bg-white px-4 text-[13px] font-bold disabled:opacity-40">
              {busy === 'dismiss' ? 'Dismissing…' : 'Dismiss'}
            </button>
            <button type="button" disabled={busy != null} onClick={() => void act('remove')} className="h-11 rounded-full px-4 text-[13px] font-bold text-white disabled:opacity-40" style={{ background: RED }}>
              {busy === 'remove' ? 'Removing…' : 'Remove message'}
            </button>
          </div>
          <p className="mt-2 text-[12px] leading-[1.5] text-[#8A8C93]">
            {dare
              ? 'Only the person who reported it stopped seeing it. Dismiss shows it to them again. Remove asks for your code and takes it away from both.'
              : 'Dismiss shows the message again and closes these reports. Remove asks for your code; the message shows as “Removed” in the chat.'}
          </p>
        </>
      )}
      {status !== 'open' && <p className="mt-3 text-[12.5px] text-[var(--muted)]">{status === 'removed' ? 'Removed.' : 'Dismissed.'}</p>}
    </aside>
  );
}

export default function ChatReports() {
  const [status, setStatus] = useState<Status>('open');
  const [items, setItems] = useState<Item[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [chats, dares] = await Promise.all([consoleApi.chatReports(status), consoleApi.dareMessageReports(status)]);
      // Each list comes sorted; while they're open, the urgent ones of both go first.
      const urgent = (item: Item) => (status === 'open' && Object.keys(item.reasons).some((k) => URGENT.has(k)) ? 0 : 1);
      const rows = [...chats, ...dares].sort((a, b) => urgent(a) - urgent(b));
      setItems(rows);
      setSelected((current) => (rows.some((r) => keyOf(r) === current) ? current : rows[0] ? keyOf(rows[0]) : null));
    } catch (error) {
      toast.error(errorText(error, "Couldn't load reports. Try again."));
    }
  }, [status]);

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  const item = items?.find((r) => keyOf(r) === selected) ?? null;
  const labels: Record<Status, string> = { open: 'Open', dismissed: 'Dismissed', removed: 'Removed' };

  return (
    <>
      <p className="mt-3 text-[12.5px] text-[var(--muted)]">
        Chats, and messages on a dare, are private, so you only see a reported message and the few before it. Self-harm, sexual, hate and harassment come first.
      </p>
      <div role="tablist" className="mt-3 flex flex-wrap gap-1.5">
        {(Object.keys(labels) as Status[]).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={status === s}
            type="button"
            onClick={() => setStatus(s)}
            className={`flex h-[34px] items-center rounded-full px-3.5 text-[12.5px] font-bold ${status === s ? 'bg-[var(--navy)] text-white' : 'border border-[var(--hairline)] bg-white'}`}
          >
            {labels[s]}
            {s === 'open' && items && status === 'open' ? ` · ${items.length}` : ''}
          </button>
        ))}
      </div>
      {items === null ? (
        <div className="mt-4 h-[240px] animate-pulse rounded-[18px] bg-[var(--card)]" aria-busy="true" />
      ) : items.length === 0 ? (
        <div className="mt-3.5 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] px-5 py-8 text-center text-[13px] text-[var(--muted)]">
          {status === 'open' ? 'No chat messages reported right now.' : `Nothing ${status} yet.`}
        </div>
      ) : (
        <div className="mt-3.5 flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1 overflow-x-auto rounded-[18px] border border-[var(--hairline)] bg-[var(--card)]">
            <table className="w-full min-w-[440px] border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FA] text-left text-[12px] font-semibold text-[var(--muted)]">
                  <th className="px-3.5 py-2.5">Message</th>
                  <th className="px-3.5 py-2.5">Reports</th>
                  <th className="px-3.5 py-2.5">Why</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr
                    key={keyOf(r)}
                    onClick={() => setSelected(keyOf(r))}
                    className={`cursor-pointer border-t border-[#E3E6EB] ${keyOf(r) === selected ? 'bg-[#FFF6D6]' : 'hover:bg-[#F7F8FA]'}`}
                  >
                    <td className="max-w-[320px] px-3.5 py-3">
                      <button type="button" className="w-full text-left" onClick={() => setSelected(keyOf(r))}>
                        <b className="line-clamp-1">{r.deleted_by_writer && !onDare(r) ? 'Deleted by writer' : r.body}</b>
                        <span className="block text-[12.5px] text-[var(--muted)]">
                          {who(r)} · {onDare(r) ? 'dare' : 'in'} “{titleOf(r)}”
                        </span>
                      </button>
                    </td>
                    <td className="px-3.5 py-3 font-bold">{r.reports}</td>
                    <td className="px-3.5 py-3" style={Object.keys(r.reasons).some((k) => URGENT.has(k)) && status === 'open' ? { color: RED, fontWeight: 700 } : undefined}>
                      {reasons(r)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {item && <Detail key={keyOf(item)} item={item} status={status} onDone={() => void load()} />}
        </div>
      )}
    </>
  );
}
