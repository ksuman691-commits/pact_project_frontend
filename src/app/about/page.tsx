import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import { COMPANY } from '@/content/company';
import { PROMISE, pageSocial } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'About',
  description: 'Why CirclePact exists, what we believe about showing up, and how to reach us.',
  alternates: { canonical: '/about' },
  ...pageSocial('About CirclePact', PROMISE, '/about'),
};

const BELIEFS = [
  {
    title: 'Small, daily and seen beats big and private',
    body: 'Most goals fade quietly. A pact is one thing, every day, for a set number of days, with a photo to show for it. When the people you care about can see it, you show up more often.',
  },
  {
    title: 'Forgiving, not punishing',
    body: 'Every week has a rest day. Miss a day and come back within 48 hours, and it costs only half. The point is to keep going, not to be perfect.',
  },
  {
    title: 'Your people, your rules',
    body: 'You decide who sees each pact. Private circles stay private. Using your posts for AI training or sharing data with advertisers is off unless you turn it on.',
  },
  {
    title: 'About anything you care about',
    body: 'Running, reading, studying, saving, calling your parents, writing a page a day. CirclePact never assumes what your pact should be.',
  },
];

export default function AboutPage() {
  const contact = COMPANY.supportEmail || COMPANY.privacyEmail;
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <SiteHeader sections={false} />
      <main id="main" className="mx-auto max-w-3xl px-5 pb-16 pt-12">
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">About</p>
        <h1 className="mt-2 text-balance text-[36px] font-extrabold leading-[1.08] tracking-tight md:text-[46px]">
          We help people do the thing they said they&apos;d do.
        </h1>
        <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-[var(--muted)]">
          CirclePact turns a promise into a pact: say what you&apos;ll do and for how long, post proof each day, and let a circle of
          friends keep you honest. It&apos;s made in India, works on any phone, and is free to use.
        </p>

        <h2 className="mt-14 text-[22px] font-extrabold tracking-tight">What we believe</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {BELIEFS.map((b) => (
            <li key={b.title} className="rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] p-5">
              <h3 className="text-[16.5px] font-extrabold">{b.title}</h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-[var(--muted)]">{b.body}</p>
            </li>
          ))}
        </ul>

        <h2 className="mt-14 text-[22px] font-extrabold tracking-tight">Get in touch</h2>
        {contact ? (
          <ul className="mt-4 space-y-2 text-[15.5px] leading-relaxed">
            {COMPANY.supportEmail && (
              <li>
                Help and feedback:{' '}
                <a href={`mailto:${COMPANY.supportEmail}`} className="font-bold text-[var(--navy)] underline underline-offset-2">{COMPANY.supportEmail}</a>
              </li>
            )}
            {COMPANY.privacyEmail && (
              <li>
                Your data and privacy:{' '}
                <a href={`mailto:${COMPANY.privacyEmail}`} className="font-bold text-[var(--navy)] underline underline-offset-2">{COMPANY.privacyEmail}</a>
              </li>
            )}
          </ul>
        ) : (
          <p className="mt-4 text-[15.5px] leading-relaxed text-[var(--muted)]">
            The fastest way to reach us is through the app: report anything from its menu, and our team reads every report.
          </p>
        )}
        <p className="mt-3 text-[15.5px] leading-relaxed text-[var(--muted)]">
          The <Link href="/privacy" className="font-semibold text-[var(--navy)] underline underline-offset-2">Privacy Policy</Link> explains how to see, correct or delete your data, and how to raise a complaint.
        </p>
        <p className="mt-6 text-[13.5px] text-[var(--muted)]">
          GIFs: <a href="https://googlefonts.github.io/noto-emoji-animation/" className="underline underline-offset-2">Noto animated emoji</a> by Google, <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-2">CC BY 4.0</a>, resized.
        </p>
        {COMPANY.legalName && <p className="mt-6 text-[13.5px] text-[var(--muted)]">CirclePact is run by {COMPANY.legalName}.</p>}

        <div className="cp-inline mt-14 rounded-[22px] bg-[var(--ink)] px-6 py-8 text-center text-white [--cp-r:22px]">
          <p className="text-[22px] font-extrabold tracking-tight">{PROMISE}</p>
          <Link href="/auth/register" className="mx-auto mt-5 inline-flex h-12 items-center rounded-full bg-white px-7 text-[15px] font-extrabold text-[var(--ink)]">
            Start a 7-day pact
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
