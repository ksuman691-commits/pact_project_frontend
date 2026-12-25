'use client';

import Link from 'next/link';
import { EyeOff, Images, X } from 'lucide-react';
import Ticket from '@/components/ui/Ticket';
import DetailPageHeader from '@/components/DetailPageHeader';
import { SUPPORT_EMAIL } from '@/lib/paused';

export interface TakenDown {
  at: string;
  reason: string | null;
  reason_label: string;
  note: string | null;
}

/** What a creator sees when the team took their pact down. Nobody else can open it. */
export default function TakenDownPact({ title, takenDown }: { title: string; takenDown: TakenDown }) {
  const subject = encodeURIComponent(`My pact “${title}” was taken down`);
  return (
    <>
      <DetailPageHeader title={title} backHref="/feed" maxWidthClassName="max-w-md" />
      <main id="main" className="mx-auto min-h-[calc(100dvh-60px)] max-w-md bg-[var(--paper)] px-4 pb-28 pt-4">
        <Ticket
          tone="over"
          label="Taken down"
          top={
            <div className="px-4 pb-5 pt-4">
              <p className="text-[14px] font-bold">Taken down · only you can see it</p>
              <h1 className="mt-1 break-words text-[28px] font-extrabold leading-[1.1] tracking-[-0.035em]">{title}</h1>
            </div>
          }
        >
          <ul className="flex flex-col gap-4 px-4 pb-5 pt-5">
            <Fact icon={<X className="size-4" strokeWidth={3} />} title={takenDown.reason_label} text={takenDown.note ? `“${takenDown.note}”` : 'Our team found it breaks the community rules.'} />
            <Fact icon={<Images className="size-4" strokeWidth={2.3} />} title="Your moments are safe" text="They're kept, not deleted." />
            <Fact icon={<EyeOff className="size-4" strokeWidth={2.3} />} title="Hidden from everyone else" text="People who were watching can't open it any more." />
          </ul>
        </Ticket>
        <a
          href={`mailto:${SUPPORT_EMAIL}?subject=${subject}`}
          className="mt-4 flex min-h-[56px] flex-col items-center justify-center rounded-full border-[1.5px] border-[var(--ink)] text-[15.5px] font-extrabold leading-tight text-[var(--ink)]"
        >
          Think this is wrong? Write to us
          <span className="text-[13px] font-medium text-[var(--muted)]">{SUPPORT_EMAIL}</span>
        </a>
        <Link href="/pacts/create" className="mt-2.5 flex h-[52px] items-center justify-center rounded-full bg-[var(--navy)] text-[15.5px] font-extrabold text-white">
          Start a new pact
        </Link>
      </main>
    </>
  );
}

function Fact({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--muted)] text-white" aria-hidden="true">{icon}</span>
      <span className="min-w-0 pt-[5px]">
        <b className="block text-[16px] font-bold leading-[1.3]">{title}</b>
        <span className="mt-0.5 block break-words text-[14px] leading-[1.4] text-[var(--muted)]">{text}</span>
      </span>
    </li>
  );
}
