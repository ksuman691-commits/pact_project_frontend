'use client';

import { useEffect, useState } from 'react';
import { readNext } from '@/lib/authNext';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import GoogleSignInButton from '@/components/GoogleSignInButton';

/**
 * Sign in. Google only since 11 Dec 2026 (security audit CP-01); Apple and LinkedIn
 * will sit next to it. People who signed up with email and a password use Google with
 * the same address and land in their own account.
 */
export default function Login() {
  // Keep ?next= when switching to sign-up, so a shared link still lands where it pointed.
  const [registerHref, setRegisterHref] = useState('/auth/register');
  useEffect(() => {
    const next = readNext('');
    if (next) setRegisterHref(`/auth/register?next=${encodeURIComponent(next)}`);
  }, []);

  return (
    <AuthShell heading="Welcome back">
      <div className="overflow-hidden rounded-full border border-[var(--hairline)] bg-[var(--card)] [&>*]:w-full">
        <GoogleSignInButton />
      </div>

      <p className="mt-4 text-center text-[13px] leading-snug text-[var(--muted)]">
        Signed up with an email and password before? Continue with Google using that same email address. Your pacts and circles are all there.
      </p>

      <p className="mt-6 text-center text-[14px] text-[var(--muted)]">
        New here?{' '}
        <Link href={registerHref} className="font-semibold text-[var(--navy)] hover:text-[var(--navy-hover)] hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
