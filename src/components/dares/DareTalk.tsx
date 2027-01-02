'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Ban, Copy, Flag, Lock, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '@/components/Avatar';
import ProfileLink from '@/components/ProfileLink';
import { SettingsButton } from '@/components/profile/SettingsGroup';
import Panel from '@/components/ui/Panel';
import ReportSheet from '@/components/ui/ReportSheet';
import Sheet, { SheetButton, SheetGroup, SheetTitle } from '@/components/ui/Sheet';
import { useDareTalk } from '@/hooks/useDareTalk';
import { ago } from '@/lib/dareTime';
import { creatorFace, dareState, firstName, recipientFace, type DareRole } from '@/lib/dareView';
import { toErrorMessage } from '@/lib/errorMessages';
import { queryKeys } from '@/lib/queryKeys';
import { blockService, dareService } from '@/services/api';
import type { Dare, DareTalkMessage, DareTalkPage } from '@/types';

/** Same as MAX_BODY in the backend's services/dare_talk.py. */
const MAX = 500;
/** How many show before "Earlier messages". */
const SHOWN = 6;

const REASONS = [
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'spam', label: 'Spam or scam' },
  { id: 'hate', label: 'Hate' },
  { id: 'sexual', label: 'Sexual content' },
  { id: 'self_harm', label: 'Self-harm' },
  { id: 'other', label: 'Something else' },
] as const;

/** One tap puts these in the box; they still press Send. */
function starters(dare: Dare, role: DareRole): string[] {
  const state = dareState(dare);
  if (state !== 'awaiting_review' && state !== 'completed') return [];
  return role === 'creator' ? ['Well done! 👏', 'Haha, love it 😂', 'Didn’t think you’d do it'] : ['Your turn next 😏', 'That was tough', 'What do you think?'];
}

/**
 * Under the proof: the person who dared and the person who did it, talking (owner, 2 Jan 2027).
 * Only the two of them see it, in a dare to everyone too. The server decides when it's there:
 * `dare.talk` is empty until the first proof, for anyone else, and across a block.
 */
export default function DareTalk({ dare, role }: { dare: Dare; role: DareRole }) {
  const queryClient = useQueryClient();
  const key = queryKeys.dares.talk(dare.id);
  const { data, isError, refetch } = useDareTalk(dare.id, Boolean(dare.talk));
  const [older, setOlder] = useState<DareTalkMessage[]>([]);
  const [olderLeft, setOlderLeft] = useState<boolean | null>(null);
  const [all, setAll] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [selected, setSelected] = useState<DareTalkMessage | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const other = role === 'creator' ? recipientFace(dare) : creatorFace(dare);
  const name = firstName(other?.name ?? 'Someone');
  const messages = useMemo(() => {
    const seen = new Set<number>();
    return [...older, ...(data?.messages ?? [])].filter((m) => !seen.has(m.id) && Boolean(seen.add(m.id)));
  }, [older, data?.messages]);
  const shown = all ? messages : messages.slice(-SHOWN);
  const hasEarlier = shown.length < messages.length || (olderLeft ?? data?.has_more ?? false);
  const newest = messages.length ? messages[messages.length - 1].id : 0;
  const unread = dare.talk?.unread ?? 0;

  // Read once the newest message is really on screen: the proof above can be taller than the phone.
  const readUpTo = useRef(0);
  useEffect(() => {
    const end = endRef.current;
    if (!end || !newest || !unread || readUpTo.current >= newest) return;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || document.visibilityState !== 'visible') return;
      watch.disconnect();
      readUpTo.current = newest;
      void dareService.readTalk(dare.id, newest).then(
        () => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.dares.detail(dare.id), exact: true });
          void queryClient.invalidateQueries({ queryKey: queryKeys.dares.mine() });
          void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.list() });
          void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount() });
        },
        () => {
          readUpTo.current = 0;
        },
      );
    });
    watch.observe(end);
    return () => watch.disconnect();
  }, [newest, unread, dare.id, queryClient]);

  // From the notification, or the line on the card (?talk=1): straight to the newest message. The
  // photo above takes its shape as it loads, so stay with it until then, or until they scroll.
  const ready = Boolean(data);
  useEffect(() => {
    if (!ready || new URLSearchParams(window.location.search).get('talk') !== '1') return;
    const go = () => boxRef.current?.scrollIntoView({ block: 'end' });
    go();
    const sizes = new ResizeObserver(go);
    sizes.observe(document.body);
    const stop = () => {
      sizes.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('keydown', stop);
    };
    const timer = window.setTimeout(stop, 4000);
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('keydown', stop);
    return stop;
  }, [ready, dare.id]);

  // The box grows with what's in it.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  if (!dare.talk) return null;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.dares.detail(dare.id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dares.mine() });
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const message = await dareService.say(dare.id, body);
      queryClient.setQueryData<DareTalkPage>(key, (old) => (old ? { ...old, messages: [...old.messages.filter((m) => m.id !== message.id), message] } : old));
      setText('');
      refresh();
    } catch (error) {
      // What they wrote stays in the box.
      toast.error(toErrorMessage(error, "Couldn't send that. Try again."));
    } finally {
      setSending(false);
    }
  };

  const showEarlier = async () => {
    if (!all && shown.length < messages.length) {
      setAll(true);
      return;
    }
    const first = messages[0]?.id;
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await dareService.getTalk(dare.id, first);
      setOlder((prev) => [...page.messages, ...prev]);
      setOlderLeft(page.has_more);
      setAll(true);
    } catch (error) {
      toast.error(toErrorMessage(error, "Couldn't load those. Try again."));
    } finally {
      setLoadingOlder(false);
    }
  };

  const gone = (id: number) => {
    setOlder((prev) => prev.filter((m) => m.id !== id));
    queryClient.setQueryData<DareTalkPage>(key, (old) => (old ? { ...old, messages: old.messages.filter((m) => m.id !== id) } : old));
    refresh();
  };

  const chips = data && messages.length === 0 && !text && data.can_post ? starters(dare, role) : [];

  return (
    <div ref={boxRef} className="scroll-mb-[110px] scroll-mt-[72px]">
      <Panel
        title={`You and ${name}`}
        tone="talk"
        className="mx-1.5 sm:mx-0"
        aside={
          <span className="flex shrink-0 items-center gap-1 text-[12.5px] text-[var(--muted)]">
            <Lock className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            Only you two
          </span>
        }
      >
        <div className="px-3 pb-3 pt-3">
          {isError && !data && (
            <p className="mb-3 px-1 text-[13px] text-[var(--muted)]">
              Couldn&apos;t load the messages.{' '}
              <button type="button" onClick={() => void refetch()} className="min-h-11 font-extrabold text-[var(--navy)]">
                Try again
              </button>
            </p>
          )}
          {hasEarlier && (
            <button type="button" onClick={() => void showEarlier()} disabled={loadingOlder} className="mx-auto mb-1 flex h-11 items-center px-4 text-[12.5px] font-extrabold text-[var(--navy)] disabled:opacity-50">
              {loadingOlder ? 'Loading…' : 'Earlier messages'}
            </button>
          )}

          {shown.length > 0 && (
            <ol className="mb-3 flex flex-col gap-1" aria-label={`Messages between you and ${name}`}>
              {shown.map((m, i) => {
                // The photo and the time go once, under the last of several in a row.
                const last = shown[i + 1]?.is_mine !== m.is_mine;
                return (
                  <li key={m.id} className={`flex items-end gap-2 ${m.is_mine ? 'justify-end' : ''} ${last && i < shown.length - 1 ? 'mb-2' : ''}`}>
                    {!m.is_mine && (
                      <span className={`w-7 shrink-0 ${last ? 'pb-[18px]' : ''}`}>
                        {last && (
                          <ProfileLink username={other?.username} name={other?.name} className="block rounded-full">
                            <Avatar name={other?.name ?? 'Someone'} avatarUrl={other?.avatarUrl} size={28} />
                          </ProfileLink>
                        )}
                      </span>
                    )}
                    <div className={`flex max-w-[80%] flex-col ${m.is_mine ? 'items-end' : 'items-start'}`}>
                      {m.removed ? (
                        <p className="rounded-[18px] border border-[var(--hairline)] px-3 py-2 text-[13px] italic leading-snug text-[var(--muted)]">Removed by the CirclePact team</p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelected(m)}
                          aria-haspopup="dialog"
                          aria-label={`${m.is_mine ? 'You' : name}: ${m.body}. Options`}
                          className={`whitespace-pre-wrap rounded-[18px] px-3 py-2 text-left text-[14px] leading-snug [overflow-wrap:anywhere] ${m.is_mine ? `bg-[var(--navy)] text-white ${last ? 'rounded-br-md' : ''}` : `bg-[var(--panel-head)] text-[var(--ink)] ${last ? 'rounded-bl-md' : ''}`}`}
                        >
                          {m.body}
                        </button>
                      )}
                      {last && <span className="mt-0.5 px-1 text-[12px] leading-[16px] text-[var(--muted)]">{ago(m.created_at)}</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <div ref={endRef} aria-hidden="true" />

          {chips.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {chips.map((line) => (
                <button
                  key={line}
                  type="button"
                  onClick={() => {
                    setText(line);
                    inputRef.current?.focus();
                  }}
                  className="h-9 rounded-full bg-[var(--card-muted)] px-3 text-[12.5px] font-semibold text-[var(--ink)] transition active:scale-95"
                >
                  {line}
                </button>
              ))}
            </div>
          )}

          {data && !data.can_post ? (
            <p className="px-1 text-[12.5px] text-[var(--muted)]">{name} isn&apos;t on CirclePact any more, so you can&apos;t write here.</p>
          ) : (
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="flex min-h-11 min-w-0 flex-1 items-center rounded-[22px] border border-[var(--edge-btn)] bg-white px-3.5 focus-within:border-[var(--navy)]">
                <span className="sr-only">Message to {name}</span>
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={MAX}
                  rows={1}
                  placeholder={`Message ${name}`}
                  className="max-h-32 w-full resize-none bg-transparent py-2.5 text-[16px] leading-snug !outline-none placeholder:whitespace-nowrap placeholder:text-[#6B7079]"
                />
              </label>
              <button type="submit" disabled={!text.trim() || sending} aria-label={sending ? 'Sending' : 'Send'} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-white transition active:scale-95 disabled:opacity-40">
                <Send className="size-5" strokeWidth={2} aria-hidden="true" />
              </button>
            </form>
          )}
        </div>
      </Panel>

      {selected && <MessageSheet dare={dare} message={selected} name={name} otherId={role === 'creator' ? dare.recipient?.user_id : dare.creator_id} onClose={() => setSelected(null)} onGone={gone} onBlocked={refresh} />}
    </div>
  );
}

/** Tap a message: copy it, delete your own, or report or block the other person. */
function MessageSheet({ dare, message, name, otherId, onClose, onGone, onBlocked }: { dare: Dare; message: DareTalkMessage; name: string; otherId?: number | null; onClose: () => void; onGone: (id: number) => void; onBlocked: () => void }) {
  const [mode, setMode] = useState<'menu' | 'report' | 'block'>('menu');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>, done: string, after: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      toast.success(done);
      after();
      onClose();
    } catch (error) {
      toast.error(toErrorMessage(error, 'Something went wrong. Try again.'));
      setBusy(false);
    }
  };

  if (mode === 'report') {
    return (
      <ReportSheet
        onClose={onClose}
        title="Report this message"
        sub={`You won't see it any more, and we'll take a look. ${name} won't know it was you.`}
        reasons={REASONS}
        action="Send report"
        onSend={async (reason) => {
          try {
            await dareService.reportTalk(dare.id, message.id, reason);
            toast.success('Reported. Thank you.');
            onGone(message.id);
            return true;
          } catch (error) {
            toast.error(toErrorMessage(error, "Couldn't send that report. Try again."));
            return false;
          }
        }}
      />
    );
  }

  return (
    <Sheet open onClose={onClose} label="Message options" locked={busy}>
      {mode === 'menu' ? (
        <>
          <p className="line-clamp-2 px-1 text-[13px] leading-snug text-[var(--muted)]">
            <span className="font-bold text-[var(--ink)]">{message.is_mine ? 'You' : name}</span> · {message.body}
          </p>
          <SheetGroup>
            <SettingsButton
              icon={<Copy />}
              title="Copy text"
              onClick={() => {
                void navigator.clipboard?.writeText(message.body).then(() => toast.success('Copied'));
                onClose();
              }}
            />
          </SheetGroup>
          <SheetGroup>
            {message.is_mine ? (
              <SettingsButton icon={<Trash2 />} title="Delete for both of you" danger onClick={() => void run(() => dareService.deleteTalk(dare.id, message.id), 'Message deleted', () => onGone(message.id))} />
            ) : (
              <>
                <SettingsButton icon={<Flag />} title="Report message" danger onClick={() => setMode('report')} />
                {otherId != null && <SettingsButton icon={<Ban />} title={`Block ${name}`} danger onClick={() => setMode('block')} />}
              </>
            )}
          </SheetGroup>
        </>
      ) : (
        <>
          <SheetTitle sub="They won't be told. You can unblock them in Edit profile.">Block {name}?</SheetTitle>
          <ul className="flex list-disc flex-col gap-1.5 pl-6 pr-1 text-[13px] leading-snug">
            <li>These messages close for both of you.</li>
            <li>You won&apos;t see each other&apos;s moments, comments or replies.</li>
            <li>They can&apos;t follow you, dare you, invite you or join your pacts.</li>
          </ul>
          <div className="flex flex-col gap-2">
            <SheetButton tone="danger" disabled={busy} onClick={() => void run(() => blockService.block(Number(otherId)), `${name} is blocked`, onBlocked)}>
              Block {name}
            </SheetButton>
            <SheetButton tone="quiet" onClick={() => setMode('menu')}>
              Cancel
            </SheetButton>
          </div>
        </>
      )}
    </Sheet>
  );
}
