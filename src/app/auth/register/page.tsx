'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, EyeOff, Lock, UserCheck } from 'lucide-react';
import { readNext } from '@/lib/authNext';
import AuthShell from '@/components/AuthShell';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { NoticeItems } from '@/components/legal/ConsentNotice';
import PausedNote from '@/components/app/PausedNote';
import { usePaused } from '@/lib/appStatus';

/**
 * Create an account. Google only since 11 Dec 2026 (security audit CP-01).
 *
 * The button comes first (site review item 6). Nothing is created when it's pressed:
 * for a new Google account the server answers 409 consent_required, and the full notice
 * opens in a sheet with its tick boxes ("Before we create your account"). Only after
 * "Agree and continue" is the account made and the consent recorded. Someone who already
 * has an account is simply signed in. So the button can't skip consent (site review
 * item 2), and the page itself stays light: a short summary, with the full notice one
 * tap away. Date of birth is asked right after, by the age check (AgeVerificationGate).
 */
export default function Register() {
  const signupsPaused = usePaused('signups');

  const [loginHref, setLoginHref] = useState('/auth/login');
  useEffect(() => {
    const next = readNext('');
    if (next) setLoginHref(`/auth/login?next=${encodeURIComponent(next)}`);
  }, []);

  return (
    <AuthShell heading="Create your account" subheading="Free, for people 18 and over. It takes about a minute.">
      {signupsPaused && (
        <div className="mb-4">
          <PausedNote text={signupsPaused} />
        </div>
      )}

      <div className={signupsPaused ? 'pointer-events-none opacity-60' : ''} aria-disabled={signupsPaused ? true : undefined}>
        <GoogleSignInButton />
      </div>

      <ol className="m-0 mt-4 flex list-none flex-wrap items-center justify-center gap-x-2 gap-y-1 p-0 text-[12.5px] font-semibold text-[var(--muted)]" aria-label="What happens next">
        <li>1. Google</li>
        <li aria-hidden>→</li>
        <li>2. Your data choices</li>
        <li aria-hidden>→</li>
        <li>3. Date of birth</li>
      </ol>

      <section aria-labelledby="data-short" className="mt-6 rounded-[14px] border border-[var(--hairline)] bg-[var(--paper)] px-4 py-3.5 text-[12.5px] leading-snug text-[var(--ink-soft)]">
        <h2 id="data-short" className="m-0 text-[13px] font-semibold text-[var(--ink)]">Your data, in short</h2>
        <ul className="m-0 mt-2.5 list-none space-y-2 p-0">
          <li className="flex gap-2.5"><UserCheck aria-hidden className="mt-px size-4 shrink-0 text-[var(--navy)]" />You choose who sees each pact and photo.</li>
          <li className="flex gap-2.5"><EyeOff aria-hidden className="mt-px size-4 shrink-0 text-[var(--navy)]" />AI training and sharing with advertisers stay off unless you turn them on.</li>
          <li className="flex gap-2.5"><Lock aria-hidden className="mt-px size-4 shrink-0 text-[var(--navy)]" />Nothing is saved until you read the notice and agree, on the next step.</li>
        </ul>
        <details className="group mt-3 border-t border-[var(--hairline)] pt-2.5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-[var(--navy)]">
            What we collect, and why
            <ChevronDown aria-hidden className="size-4 transition group-open:rotate-180" />
          </summary>
          <div className="mt-2.5">
            <NoticeItems />
            <p className="m-0 mt-2.5">
              Full details are in the{' '}
              <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-[var(--navy)] underline">Privacy Policy</a> and the{' '}
              <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-[var(--navy)] underline">Terms of Service</a>.
            </p>
          </div>
        </details>
      </section>

      <p className="mt-6 text-center text-[13px] text-[var(--muted)]">
        Already have an account?{' '}
        <Link href={loginHref} className="font-semibold text-[var(--navy)] hover:text-[var(--navy-hover)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
