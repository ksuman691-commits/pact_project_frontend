import Link from 'next/link';
import type { ReactNode } from 'react';
import LogoMark from '@/components/LogoMark';
import { TAGLINE } from '@/lib/brand';

interface AuthShellProps {
  heading: string;
  subheading?: ReactNode;
  children: ReactNode;
}

export const authInputClass =
  'h-12 w-full rounded-[6px] border border-[var(--hairline)] bg-[var(--card)] px-3.5 text-[14px] text-[var(--ink)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--navy)] focus:ring-2 focus:ring-[var(--navy)]';

export const authLabelClass = 'mb-1.5 block text-[12.5px] font-medium text-[var(--ink-soft)]';

export const authPrimaryButtonClass =
  'h-[52px] w-full rounded-full bg-[var(--navy)] text-[14.5px] font-semibold text-[var(--card)] transition hover:bg-[var(--navy-hover)] disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Shared cover for /auth/login and /auth/register: the logo and tagline, then a card
 * holding the form. On a phone the card fills the lower part of the screen; on a wider
 * screen it's a centred card. The logo block is kept small so the form sits well above
 * the fold on a laptop (site review item 9).
 */
export default function AuthShell({ heading, subheading, children }: AuthShellProps) {
  return (
    <main id="main" className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-[var(--paper)] md:justify-center md:py-10">
      <header className="flex flex-col items-center gap-2 px-6 pb-7 pt-[max(2.75rem,calc(env(safe-area-inset-top)+1.5rem))] text-center md:pt-0">
        <Link href="/" aria-label="CirclePact home" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)]">
          <LogoMark size={30} animate />
        </Link>
        <p className="m-0 text-[13.5px] text-[var(--muted)]">{TAGLINE}</p>
      </header>

      <section className="flex-1 rounded-t-[22px] bg-[var(--card)] px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-7 text-[var(--ink)] md:flex-none md:rounded-[22px] md:border md:border-[var(--hairline)] md:pb-8 md:shadow-[0_14px_40px_rgba(23,24,29,0.08)]">
        <h1 className="m-0 mb-1.5 text-[20px] font-bold tracking-[-0.015em]">{heading}</h1>
        {subheading ? <p className="m-0 mb-5 text-[13px] leading-snug text-[var(--muted)]">{subheading}</p> : <div className="mb-4" />}
        {children}
      </section>
    </main>
  );
}
