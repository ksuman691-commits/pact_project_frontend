'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { clearToken } from '@/services/api';
import { useAuthStore } from '@/store/auth';
import Sheet, { SheetButton, SheetTitle, sheetInput, sheetLabel } from '@/components/ui/Sheet';
import { SettingsButton } from '@/components/profile/SettingsGroup';

/** Settings row + typed-DELETE confirmation. The server keeps the account for
 *  30 days; signing in again during that time cancels the deletion. */
export default function DeleteAccount() {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = typed.trim() === 'DELETE';

  const confirm = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      await api.delete('/api/users/me', { data: { confirm: 'DELETE' } });
      // The server already ended every session, so sign out locally only
      // (calling /logout would 401 and hard-redirect, losing this message).
      clearToken();
      useAuthStore.setState({ token: null });
      setUser(null);
      toast.success('Your account will be deleted in 30 days. Sign in before then to keep it.', { duration: 6000 });
      router.replace('/auth/login');
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not delete your account. Try again.');
      setBusy(false);
    }
  };

  return (
    <>
      <SettingsButton icon={<Trash2 />} title="Delete account" danger onClick={() => setOpen(true)} />

      <Sheet open={open} onClose={() => setOpen(false)} label="Delete your account?" locked={busy}>
        <SheetTitle sub="You're signed out everywhere and your profile disappears right away.">Delete your account?</SheetTitle>
        <ul className="flex list-disc flex-col gap-1.5 pl-6 pr-1 text-[14.5px] leading-snug">
          <li><b>Changed your mind?</b> Sign in within 30 days and everything comes back.</li>
          <li>After 30 days your pacts, proofs, comments and photos are deleted. Circles you run pass to their longest member.</li>
          <li>Paid pacts people have bought stay until they end, without your name. Tip records are kept without your name.</li>
        </ul>
        <div>
          <label htmlFor="delete-confirm" className={sheetLabel}>Type DELETE to confirm</label>
          <input id="delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" className={`${sheetInput} h-12`} />
        </div>
        <div className="flex flex-col gap-2">
          <SheetButton tone="danger" onClick={() => void confirm()} disabled={!ready || busy}>{busy ? 'Deleting…' : 'Delete account'}</SheetButton>
          <SheetButton tone="quiet" onClick={() => setOpen(false)} disabled={busy}>Keep my account</SheetButton>
        </div>
      </Sheet>
    </>
  );
}
