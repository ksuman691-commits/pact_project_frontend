'use client';

import { useEffect, useState } from 'react';
import { Share, Smartphone } from 'lucide-react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * "Do I need an app?" answered on the spot. CirclePact is a web app that installs to the
 * Home Screen (manifest.json). Android Chrome offers a one-tap install; on an iPhone we
 * show the two Safari steps; on a computer we say to open it on the phone.
 */
export default function InstallHint() {
  const [kind, setKind] = useState<'android' | 'ios' | 'desktop' | 'installed'>('desktop');
  const [promptEvent, setPromptEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    if (standalone) setKind('installed');
    else if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)) setKind('ios');
    else if (/Android/.test(ua)) setKind('android');

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (kind === 'installed') return null;

  return (
    <div className="flex items-start gap-3 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] p-4">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--navy)]">
        <Smartphone className="size-5" />
      </span>
      <div className="min-w-0 flex-1 text-[14px] leading-relaxed text-[var(--muted)]">
        <p className="font-bold text-[var(--ink)]">No download needed</p>
        {promptEvent ? (
          <>
            <p>Add CirclePact to your Home Screen. It opens like an app and can remind you each day.</p>
            <button
              type="button"
              onClick={async () => {
                await promptEvent.prompt();
                await promptEvent.userChoice.catch(() => null);
                setPromptEvent(null);
              }}
              className="mt-2.5 inline-flex h-10 items-center rounded-full bg-[var(--navy)] px-5 text-[14px] font-bold text-white hover:bg-[var(--navy-hover)]"
            >
              Add to Home Screen
            </button>
          </>
        ) : kind === 'ios' ? (
          <p>
            In Safari, tap <Share aria-label="Share" className="mx-0.5 inline size-4 -translate-y-px" /> <b className="text-[var(--ink)]">Share</b>, then{' '}
            <b className="text-[var(--ink)]">Add to Home Screen</b>. It opens like an app and can remind you each day.
          </p>
        ) : kind === 'android' ? (
          <p>
            In Chrome, open the <b className="text-[var(--ink)]">⋮</b> menu and tap <b className="text-[var(--ink)]">Add to Home screen</b>. It opens like an app and can remind you each day.
          </p>
        ) : (
          <p>CirclePact works in your phone&apos;s browser. Open <b className="text-[var(--ink)]">circlepact.com</b> on your phone and add it to your Home Screen.</p>
        )}
      </div>
    </div>
  );
}
