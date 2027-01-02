'use client';

import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import type { Dare } from '@/types';

/** On a dare's card: the newest thing either of them said, or a way to say the first. Opens the dare at the messages. */
export default function DareTalkLine({ dare, name }: { dare: Dare; name: string }) {
  if (!dare.talk) return null;
  const { last, unread } = dare.talk;
  return (
    <Link
      href={`/dares/${dare.id}?talk=1`}
      onClick={(e) => e.stopPropagation()}
      className="mx-3.5 flex min-h-11 items-center gap-2 border-t border-[var(--hairline)] text-[13px] text-[var(--muted)]"
    >
      <MessageCircle className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className={`min-w-0 flex-1 truncate ${unread ? 'font-semibold text-[var(--ink)]' : ''}`}>
        {last ? (
          <>
            <b className="font-semibold text-[var(--ink)]">{last.mine ? 'You' : name}:</b> {last.body}
          </>
        ) : (
          `Say something to ${name}`
        )}
      </span>
      {unread > 0 && (
        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--navy)] px-1.5 text-[12px] font-bold tabular-nums text-white">
          {unread > 9 ? '9+' : unread}
          <span className="sr-only"> unread</span>
        </span>
      )}
    </Link>
  );
}
