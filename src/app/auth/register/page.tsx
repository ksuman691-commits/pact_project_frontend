'use client';

import { useEffect, useState } from 'react';
import { readNext } from '@/lib/authNext';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import ConsentNotice from '@/components/legal/ConsentNotice';
import PausedNote from '@/components/app/PausedNote';
import { usePaused } from '@/lib/appStatus';
import { EMPTY_CONSENT, type ConsentChoices } from '@/lib/consent';

/**
 * Create an account. Google only since 11 Dec 2026 (security audit CP-01): an email
 * sign-up never proved the address was yours. The notice is shown here first; if it
 * isn't ticked, the Google button asks for it in a sheet before anything is saved.
 * Date of birth is asked right after, by the age check (AgeVerificationGate).
 */
export default function Register() {
  const signupsPaused = usePaused('signups');
  const [consent, setConsent] = useState<ConsentChoices>(EMPTY_CONSENT);

  const [loginHref, setLoginHref] = useState('/auth/login');
  useEffect(() => {
    const next = readNext('');
    if (next) setLoginHref(`/auth/login?next=${encodeURIComponent(next)}`);
  }, []);

  return (
    <AuthShell heading="Create your account">
      <div className="flex flex-col gap-4">
        {signupsPaused && <PausedNote text={signupsPaused} />}
        <p className="m-0 text-[14px] leading-snug text-[var(--muted)]">
          CirclePact is for people 18 and over. Sign up with your Google account; we&apos;ll ask your date of birth next.
        </p>
        <ConsentNotice value={consent} onChange={setConsent} />
      </div>

      <div className={`mt-4 overflow-hidden rounded-full border border-[var(--hairline)] bg-[var(--card)] [&>*]:w-full ${signupsPaused ? 'pointer-events-none opacity-60' : ''}`}>
        <GoogleSignInButton consent={consent} />
      </div>

      <p className="mt-6 text-center text-[14px] text-[var(--muted)]">
        Already have an account?{' '}
        <Link href={loginHref} className="font-semibold text-[var(--navy)] hover:text-[var(--navy-hover)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
