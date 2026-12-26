import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { OpenCircle } from '@/lib/openCircles';

/** Member counts start showing at 10; below that "Open to join" says more than "3 members". */
const SHOW_COUNT_FROM = 10;

/**
 * Real open circles run by CirclePact, each linking to its public wall where people can
 * join. This is the home page's proof that people are here: nothing on it is made up.
 */
export default function OpenCircles({ circles }: { circles: OpenCircle[] }) {
  if (circles.length < 3) return null;
  const total = circles.reduce((n, c) => n + c.members, 0);
  return (
    <section aria-labelledby="open-circles-heading" className="mx-auto max-w-5xl px-5 pb-14">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="open-circles-heading" className="text-[20px] font-extrabold tracking-tight md:text-[24px]">Start in an open circle</h2>
          <p className="mt-1 max-w-lg text-[13.5px] leading-relaxed text-[var(--muted)]">
            Circles run by CirclePact, open to anyone. Join one and start alongside people working on the same thing.
          </p>
        </div>
        {total >= 50 && <p className="text-[13px] font-semibold text-[var(--ink)]">{total.toLocaleString('en-IN')} people in these circles</p>}
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-4">
        {circles.map((c) => (
          <li key={c.id}>
            <Link
              href={`/circles/${c.id}/wall`}
              className="group flex h-full items-center gap-3 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] p-3.5 transition hover:-translate-y-0.5 hover:border-[var(--navy)] hover:shadow-[0_8px_20px_rgba(23,24,29,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)]"
            >
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] text-[19px]">
                {c.emoji || '◯'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block text-[13.5px] font-bold leading-snug text-[var(--ink)]">{c.name}</span>
                <span className="block text-[12.5px] text-[var(--muted)]">
                  {c.members >= SHOW_COUNT_FROM ? `${c.members.toLocaleString('en-IN')} members` : 'Open to join'}
                </span>
              </span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 text-[var(--muted)] transition group-hover:text-[var(--navy)]" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
