'use client';

import { useEffect, useState } from 'react';
import { onOldAddress, SITE_HOST, SITE_URL } from '@/lib/siteUrl';

/**
 * Shown only to people whose app still opens the old address: where CirclePact lives now, and
 * how to swap the copy on their Home Screen. Videos can't be posted from the old address, so
 * it can't be closed. No z-index on purpose: full-screen pages (Send a dare, search, the camera)
 * must cover it, or it would hide their Back button.
 */
export default function MovedNotice() {
  const [href, setHref] = useState<string | null>(null);

  // After the first paint, so it matches the server's HTML.
  useEffect(() => {
    if (!onOldAddress()) return;
    const target = `${SITE_URL}/feed`;
    // From an installed app, a plain link opens a small browser window that can't add to the
    // Home Screen. On Android, ask for Chrome itself, and use the plain link if it isn't there.
    setHref(
      /Android/.test(navigator.userAgent)
        ? `intent://${SITE_HOST}/feed#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(target)};end`
        : target,
    );
  }, []);

  if (!href) return null;
  return (
    <div role="status" className="bg-[var(--navy)] px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-[12.5px] leading-[1.4] text-white">
      <div className="mx-auto flex max-w-md items-center gap-3">
        <p className="min-w-0 flex-1">
          <b className="block text-[13.5px]">CirclePact has moved to {SITE_HOST}</b>
          Videos can&apos;t be posted from this old version. Sign in on the new one, add it to your Home Screen, then remove this one.
        </p>
        <a href={href} className="flex h-11 shrink-0 items-center rounded-full bg-white px-4 text-[13px] font-bold text-[var(--navy)]">
          Open
        </a>
      </div>
    </div>
  );
}
