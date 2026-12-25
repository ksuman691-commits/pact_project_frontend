'use client';

import { useEffect } from 'react';
import '@/styles/globals.css';

/**
 * Last-resort fallback for errors thrown by the root layout itself (e.g. a
 * crash in AuthInitializer or QueryProvider, before BottomNav/Toaster even
 * mount). Per Next.js, this replaces the ENTIRE document — it must render
 * its own <html>/<body> and cannot assume anything from layout.tsx rendered.
 * Deliberately plain inline styles only (no next/image, no Google Fonts,
 * no lucide-react) since the failure could be anywhere in the render tree
 * that those normally depend on — this file has to be as close to
 * bulletproof as possible. The colours
 * are written out here for the same reason.
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    console.error('App error:', error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main id="main" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '64px 24px', textAlign: 'center', background: '#F4EFE4', color: '#17181D', fontFamily: 'system-ui, sans-serif' }}>
          <title>Something went wrong · CirclePact</title>
          <p style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.04em' }}>CirclePact</p>
          <h1 style={{ marginTop: 24, fontSize: 28, fontWeight: 800, lineHeight: 1.15 }}>The app didn&apos;t load</h1>
          <p style={{ marginTop: 12, maxWidth: 360, fontSize: 15, lineHeight: 1.5, color: '#5A5C63' }}>
            Something went wrong on our side. Your pacts and streaks are safe. Loading it again usually fixes it.
          </p>
          <button type="button" onClick={() => window.location.reload()} style={{ marginTop: 28, height: 48, padding: '0 28px', borderRadius: 999, border: 0, background: '#1F3A93', color: '#fff', fontSize: 15, fontWeight: 700 }}>
            Load again
          </button>
        </main>
      </body>
    </html>
  );
}
