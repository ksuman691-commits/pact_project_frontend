'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import LogoMark from '@/components/LogoMark';
import { mayBeSignedIn } from '@/lib/session';

/**
 * The 404 page. It used to speak only to signed-in people ("Back to feed", "Go to
 * profile", and the app's bottom bar). Now it asks who's here (site review item 10):
 * signed in → Home and Your profile; signed out → the home page and Sign in.
 */
export default function NotFoundView() {
  // Read on the client; false on the server, so the first paint matches the HTML. Next.js puts this
  // page's code on every page, so it must not import the auth store or the API client.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(mayBeSignedIn()), []);

  const primary = 'inline-flex h-12 items-center justify-center rounded-full bg-[var(--navy)] px-7 text-[13.5px] font-bold text-white transition hover:bg-[var(--navy-hover)]';
  const secondary = 'inline-flex h-12 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] px-7 text-[13.5px] font-bold text-[var(--ink)] transition hover:border-[var(--edge-btn)]';

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-[var(--paper)] px-6 py-16 text-center">
      <Link href={signedIn ? '/feed' : '/'} aria-label="CirclePact home" className="mb-10">
        <LogoMark size={24} />
      </Link>

      <span aria-hidden className="flex size-20 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)]">
        <Compass className="size-9 text-[var(--navy)]" />
      </span>

      <p className="mt-6 text-[12.5px] font-semibold text-[var(--muted)]">404</p>
      <h1 className="mt-2 text-[24px] font-extrabold tracking-tight text-[var(--ink)]">This page doesn&apos;t exist</h1>
      <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-[var(--muted)]">
        {signedIn
          ? 'It may have been moved or deleted, or the link has a typo. Your pacts and circles are right where you left them.'
          : 'It may have been moved or deleted, or the link has a typo. If someone shared it with you, ask them for the link again.'}
      </p>

      <div className="mt-8 flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
        {signedIn ? (
          <>
            <Link href="/feed" className={primary}>Go to Home</Link>
            <Link href="/profile" className={secondary}>Your profile</Link>
          </>
        ) : (
          <>
            <Link href="/" className={primary}>Go to the home page</Link>
            <Link href="/auth/login" className={secondary}>Sign in</Link>
          </>
        )}
      </div>
    </main>
  );
}
