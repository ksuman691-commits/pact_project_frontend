'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Share, Smartphone } from 'lucide-react';
import { openAsApp, phoneKind, type PhoneKind } from '@/lib/androidApp';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * "Do I need an app?" answered on the spot. CirclePact is a web app that installs to the
 * Home Screen (manifest.json). Android gets the app download (/android) or a one-tap add
 * from Chrome; an iPhone the two Safari steps; a computer is told to open it on the phone.
 */
export default function InstallHint() {
  const [kind, setKind] = useState<PhoneKind | 'installed'>('desktop');
  const [promptEvent, setPromptEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    setKind(openAsApp() ? 'installed' : phoneKind());

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (kind === 'installed') return null;

  const addToHome = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    await promptEvent.userChoice.catch(() => null);
    setPromptEvent(null);
  };

  return (
    <div className="flex items-start gap-3 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] p-4">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--navy)]">
        <Smartphone className="size-5" />
      </span>
      <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-[var(--muted)]">
        <p className="font-bold text-[var(--ink)]">{kind === 'android' ? 'CirclePact for Android' : 'No download needed'}</p>
        {kind === 'android' ? (
          <>
            <p>Opens full screen from your Home screen and can remind you each day.</p>
            <Link
              href="/android"
              className="mt-2.5 inline-flex h-10 items-center rounded-full bg-[var(--navy)] px-5 text-[13px] font-bold text-white hover:bg-[var(--navy-hover)]"
            >
              Download for Android
            </Link>
            {promptEvent ? (
              <button type="button" onClick={addToHome} className="mt-1 block min-h-10 text-left font-bold text-[var(--navy)] underline underline-offset-2">
                Or add it without downloading
              </button>
            ) : (
              <p className="mt-2.5">
                Or skip the download: in Chrome, open the <b className="text-[var(--ink)]">⋮</b> menu and tap <b className="text-[var(--ink)]">Add to Home screen</b>.
              </p>
            )}
          </>
        ) : promptEvent ? (
          <>
            <p>Add CirclePact to your Home Screen. It opens like an app and can remind you each day.</p>
            <button
              type="button"
              onClick={addToHome}
              className="mt-2.5 inline-flex h-10 items-center rounded-full bg-[var(--navy)] px-5 text-[13px] font-bold text-white hover:bg-[var(--navy-hover)]"
            >
              Add to Home Screen
            </button>
          </>
        ) : kind === 'ios' ? (
          <p>
            In Safari, tap <Share aria-label="Share" className="mx-0.5 inline size-4 -translate-y-px" /> <b className="text-[var(--ink)]">Share</b>, then{' '}
            <b className="text-[var(--ink)]">Add to Home Screen</b>. It opens like an app and can remind you each day.
          </p>
        ) : (
          <p>CirclePact works in your phone&apos;s browser. Open <b className="text-[var(--ink)]">circlepact.com</b> on your phone and add it to your Home Screen.</p>
        )}
      </div>
    </div>
  );
}
