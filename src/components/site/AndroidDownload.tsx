'use client';

import { useEffect, useState } from 'react';
import { Download, Share } from 'lucide-react';
import { ANDROID_APP, phoneKind, type PhoneKind } from '@/lib/androidApp';

/**
 * The button on /android. The file only installs on Android, so an iPhone gets the Home
 * Screen steps and a computer is told to open the page on the phone.
 */
export default function AndroidDownload() {
  const [kind, setKind] = useState<PhoneKind>('android');
  useEffect(() => setKind(phoneKind()), []);

  if (kind === 'ios') {
    return (
      <div className="rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] p-5 text-[14px] leading-relaxed text-[var(--muted)]">
        <p className="font-bold text-[var(--ink)]">On an iPhone or iPad?</p>
        <p className="mt-1">
          This app is for Android. In Safari, tap <Share aria-hidden className="mx-0.5 inline size-4 -translate-y-px" />{' '}
          <b className="text-[var(--ink)]">Share</b>, then <b className="text-[var(--ink)]">Add to Home Screen</b>. CirclePact opens full screen from there.
        </p>
      </div>
    );
  }

  return (
    <div>
      {kind === 'desktop' && (
        <p className="mb-4 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] p-5 text-[14px] leading-relaxed text-[var(--muted)]">
          Open <b className="text-[var(--ink)]">circlepact.com/android</b> in Chrome on your Android phone, and download it there.
        </p>
      )}
      <a
        href={ANDROID_APP.file}
        download="CirclePact.apk"
        className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-[var(--navy)] px-8 text-[15px] font-extrabold text-white transition hover:bg-[var(--navy-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)] focus-visible:ring-offset-2 sm:inline-flex sm:w-auto"
      >
        <Download aria-hidden className="size-5" /> Download for Android
      </a>
      <p className="mt-3 text-center text-[12.5px] text-[var(--muted)] sm:text-left">
        Free · {ANDROID_APP.size} · {ANDROID_APP.minAndroid} or newer · Version {ANDROID_APP.version}
      </p>
    </div>
  );
}
