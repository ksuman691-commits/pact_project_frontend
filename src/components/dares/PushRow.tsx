'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { enablePushOnThisDevice, isSubscribedHere, notificationPermission, PushNotReadyError, pushSupport } from '@/lib/push';
import { pushService } from '@/services/api';

type Now = 'hidden' | 'off' | 'install' | 'on';

/**
 * Offers phone notifications right where they matter: you've sent a dare, or taken one. Only when
 * this phone doesn't have them yet. In iPhone Safari they need CirclePact on the Home Screen, so
 * it says that instead.
 */
export default function PushRow({ text }: { text: string }) {
  const [now, setNow] = useState<Now>('hidden');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const look = async () => {
      const support = pushSupport();
      if (support === 'unsupported' || notificationPermission() === 'denied') return;
      const { data } = await pushService.vapidKey();
      if (!data?.enabled) return;
      if (support === 'needs-install') return live && setNow('install');
      if (!(await isSubscribedHere()) && live) setNow('off');
    };
    look().catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const turnOn = async () => {
    setBusy(true);
    try {
      setNow((await enablePushOnThisDevice()) ? 'on' : 'hidden');
    } catch (error) {
      toast.error(error instanceof PushNotReadyError ? error.message : "Couldn't turn them on. Try again from Notifications.");
    } finally {
      setBusy(false);
    }
  };

  if (now === 'hidden') return null;
  return (
    <div className="mx-auto mt-3 flex w-full max-w-[420px] items-center gap-3 rounded-[18px] bg-white px-3.5 py-2.5 text-left text-[var(--ink)]">
      {now === 'on' ? <Check className="size-[18px] shrink-0 text-[var(--navy)]" strokeWidth={2.6} aria-hidden="true" /> : <Bell className="size-[18px] shrink-0 text-[var(--navy)]" aria-hidden="true" />}
      <p className="min-w-0 flex-1 text-[13px] font-medium leading-[1.35]" aria-live="polite">
        {now === 'on' ? 'Notifications are on for this phone.' : now === 'install' ? `${text} On iPhone, add CirclePact to your Home Screen first.` : text}
      </p>
      {now === 'off' && (
        <button type="button" onClick={() => void turnOn()} disabled={busy} className="h-11 shrink-0 rounded-full bg-[var(--navy)] px-4 text-[13px] font-bold text-white disabled:opacity-60">
          {busy ? 'Turning on…' : 'Turn on'}
        </button>
      )}
      {now === 'install' && (
        <Link href="/notifications/preferences" className="flex h-11 shrink-0 items-center text-[13px] font-bold underline underline-offset-4">
          How
        </Link>
      )}
    </div>
  );
}
