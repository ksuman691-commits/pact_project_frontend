'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RotateCw, WifiOff } from 'lucide-react';
import LogoMark from '@/components/LogoMark';
import { mayBeSignedIn } from '@/lib/session';

/**
 * Shown when a page crashes. It sits inside the root layout, so it keeps the same look as the
 * 404 page. A part of the app that couldn't be downloaded (offline, or an old copy after an
 * update) lands here too: trying again then needs a fresh page, not a redraw.
 */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [signedIn, setSignedIn] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    console.error('Page error:', error);
    setSignedIn(mayBeSignedIn());
    setOffline(!navigator.onLine);
  }, [error]);
  const missingPart = error.name === 'ChunkLoadError' || /loading chunk|dynamically imported module|failed to load/i.test(error.message);

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-[var(--paper)] px-6 py-16 text-center text-[var(--ink)]">
      <LogoMark size={24} className="mb-10" />
      <span aria-hidden className="flex size-20 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] text-[var(--navy)]">
        {offline ? <WifiOff className="size-9" /> : <RotateCw className="size-9" />}
      </span>
      <h1 className="mt-6 text-[24px] font-extrabold tracking-tight">{offline ? "You're offline" : "This page didn't load"}</h1>
      <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-[var(--muted)]">
        {offline ? 'Check your connection, then try again.' : 'Something went wrong on our side. Your pacts and streaks are safe.'}
      </p>
      {process.env.NODE_ENV === 'development' && <p className="mt-4 max-w-md break-words text-left text-[12px] text-[var(--muted)]">{error.message}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => (missingPart || offline ? window.location.reload() : reset())}
          className="inline-flex h-12 items-center justify-center rounded-full bg-[var(--navy)] px-7 text-[13.5px] font-bold text-white transition hover:bg-[var(--navy-hover)]"
        >
          Try again
        </button>
        <Link href={signedIn ? '/feed' : '/'} className="inline-flex h-12 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] px-7 text-[13.5px] font-bold">
          {signedIn ? 'Go to Home' : 'Go to the home page'}
        </Link>
      </div>
    </main>
  );
}
