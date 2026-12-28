import Link from 'next/link';
import { Camera, ChevronDown, Download, EyeOff, Lock, ShieldCheck, Target, Trash2, UserCheck, Users } from 'lucide-react';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import HeroPreview from '@/components/landing/HeroPreview';
import Features from '@/components/landing/Features';
import OpenCircles from '@/components/landing/OpenCircles';
import InstallHint from '@/components/landing/InstallHint';
import { APP_FAQ, MONEY_FAQ, type FaqItem } from '@/components/landing/faq';
import type { OpenCircle } from '@/lib/openCircles';

const INK = '#20232B';
const MUTED = '#5F6572';
const LINE = '#CDD1D8';
const NAVY = '#243B70';

const STEPS = [
  { icon: Target, title: 'Say it', body: 'Pick one thing to do every day, and for how long. Run 3 km for 7 days. Read 20 pages for 30.' },
  { icon: Camera, title: 'Show it', body: 'Post a photo or a 15-second video as proof each day. Life happens, so every week has one rest day.' },
  { icon: Users, title: 'Your circle keeps you honest', body: 'Friends see your moments, comment, and nudge you when you slip. It’s much harder to quit in front of people.' },
];

/** What a new person worries about most with an app built on daily photos (site review item 5). */
const PRIVACY_POINTS = [
  { icon: UserCheck, title: 'You pick who sees each pact', body: 'Everyone, your followers, or one circle. Your proof goes only where you send it.' },
  { icon: Lock, title: 'Private circles stay private', body: 'People outside a private circle can’t see it, its members or its pacts. Members invite, the owner approves.' },
  { icon: EyeOff, title: 'Off unless you turn it on', body: 'Using your posts to train AI and sharing data with advertisers are both off until you choose otherwise.' },
  { icon: ShieldCheck, title: 'Checked and moderated', body: 'Photos are checked for unsafe content, anyone can report a post, and you can block someone across the whole app.' },
  { icon: Trash2, title: 'Leave whenever you like', body: 'Delete your account from Edit profile. You sign in with Google, so we never hold a password of yours.' },
];

function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-[var(--hairline)] rounded-[20px] border border-[var(--hairline)] bg-[var(--card)]">
      {items.map((item) => (
        <details key={item.q} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14px] font-bold text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)]">
            {item.q}
            <ChevronDown aria-hidden className="size-5 shrink-0 text-[var(--muted)] transition group-open:rotate-180" />
          </summary>
          <p className="-mt-1 pb-4 text-[13px] leading-relaxed text-[var(--muted)]">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

export default function Landing({ circles = [] }: { circles?: OpenCircle[] }) {
  return (
    // overflow-x-clip: nothing decorative may make the page slide sideways.
    <div className="min-h-dvh overflow-x-clip" style={{ background: 'var(--paper)', color: INK }}>
      <SiteHeader />

      <main id="main">
        {/* Hero */}
        <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 pb-14 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-16">
          <div className="text-center md:text-left">
            <h1 className="text-balance text-[33px] font-extrabold leading-[1.05] tracking-tight md:text-[44px]">
              Say it. Show it.
              <span className="block" style={{ color: NAVY }}>Your circle keeps you honest.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-md text-pretty text-[15px] leading-relaxed md:mx-0" style={{ color: MUTED }}>
              Make a pact to do something every day. Post a photo as proof. Your friends see it, cheer you on, and notice when you skip.
            </p>
            {/* sm:justify-center: between 640 and 767 px the row is a row but the text is still centred (site review item 7). */}
            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center md:justify-start">
              <Link
                href="/auth/register"
                className="flex h-14 w-full shrink-0 items-center justify-center whitespace-nowrap rounded-full px-8 text-[15px] font-extrabold text-white shadow-[0_8px_24px_rgba(36,59,112,0.28)] transition hover:bg-[var(--navy-hover)] sm:w-auto"
                style={{ background: NAVY }}
              >
                Start a 7-day pact
              </Link>
              <span className="text-[12.5px]" style={{ color: MUTED }}>
                Free · 18+ · <a href="#questions" className="underline decoration-[var(--hairline)] underline-offset-2 hover:text-[var(--ink)]">How money works</a>
              </span>
            </div>
            <p className="mt-4 text-[13px]">
              <Link href="/android" className="inline-flex items-center gap-1.5 py-1 font-bold underline decoration-[var(--hairline)] underline-offset-4 hover:decoration-current" style={{ color: NAVY }}>
                <Download aria-hidden className="size-4" /> Download for Android
              </Link>
            </p>
            <ul className="mx-auto mt-5 flex max-w-md flex-wrap justify-center gap-x-5 gap-y-2 text-[12.5px] font-semibold md:mx-0 md:justify-start" style={{ color: INK }}>
              <li className="flex items-center gap-1.5"><UserCheck aria-hidden className="size-4" style={{ color: NAVY }} /> You choose who sees it</li>
              <li className="flex items-center gap-1.5"><EyeOff aria-hidden className="size-4" style={{ color: NAVY }} /> No AI training by default</li>
              <li className="flex items-center gap-1.5"><Camera aria-hidden className="size-4" style={{ color: NAVY }} /> Works on any phone</li>
            </ul>
          </div>
          <div className="min-w-0">
            <HeroPreview />
          </div>
        </section>

        <OpenCircles circles={circles} />

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-6 px-5 py-14" style={{ background: 'var(--card)' }}>
          <div className="mx-auto max-w-5xl">
            <h2 id="how-heading" className="text-center text-[22px] font-extrabold tracking-tight md:text-[25px]">How it works</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-[22px] p-5" style={{ background: 'var(--paper)', border: `0.5px solid ${LINE}` }}>
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-full text-white" style={{ background: NAVY }}>
                      <s.icon aria-hidden className="size-5" strokeWidth={2.4} />
                    </span>
                    <span className="text-[12.5px] font-bold" style={{ color: MUTED }}>Step {i + 1}</span>
                  </div>
                  <h3 className="mt-4 text-[16px] font-extrabold">{s.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: MUTED }}>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* What makes it different */}
        <section aria-labelledby="features-heading" className="mx-auto max-w-5xl px-5 py-14">
          <h2 id="features-heading" className="text-center text-[22px] font-extrabold tracking-tight md:text-[25px]">Made for real life</h2>
          <p className="mx-auto mt-2 max-w-md text-center text-[13.5px] leading-relaxed" style={{ color: MUTED }}>
            Built for people who mean to show up, and sometimes don&apos;t.
          </p>
          <div className="mt-8">
            <Features />
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" aria-labelledby="privacy-heading" className="scroll-mt-6 px-5 py-14 text-white" style={{ background: INK }}>
          <div className="mx-auto max-w-5xl">
            <div className="max-w-xl">
              <p className="text-[12px] font-bold uppercase tracking-[0.1em]" style={{ color: '#F4A7A9' }}>Privacy</p>
              <h2 id="privacy-heading" className="mt-2 text-white text-[24px] font-extrabold leading-tight tracking-tight md:text-[28px]">
                Your proof is for your people.
              </h2>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/70">
                Each pact goes only to the people you pick: one circle, your followers, or everyone if you choose. Nothing is public unless you make it so.
              </p>
            </div>
            <ul className="mt-9 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {PRIVACY_POINTS.map((p) => (
                <li key={p.title} className="flex gap-3.5">
                  <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                    <p.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-[14.5px] font-bold text-white">{p.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-white/70">{p.body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Link href="/privacy" className="mt-9 inline-flex items-center gap-1 text-[13px] font-bold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
              Read the Privacy Policy
            </Link>
          </div>
        </section>

        {/* Questions */}
        <section id="questions" aria-labelledby="questions-heading" className="mx-auto max-w-5xl scroll-mt-6 px-5 py-14">
          <h2 id="questions-heading" className="text-center text-[22px] font-extrabold tracking-tight md:text-[25px]">Questions</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div>
              <h3 className="mb-3 text-[12.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>How money works</h3>
              <Faq items={MONEY_FAQ} />
            </div>
            <div>
              <h3 className="mb-3 text-[12.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>Using CirclePact</h3>
              <Faq items={APP_FAQ} />
              <div className="mt-4">
                <InstallHint />
              </div>
            </div>
          </div>
        </section>

        {/* Last call */}
        <section className="px-5 pb-16 pt-4 text-center">
          <h2 className="mx-auto max-w-md text-balance text-[24px] font-extrabold leading-tight tracking-tight">
            Pick one thing. Bring a friend. Start today.
          </h2>
          <Link
            href="/auth/register"
            className="mx-auto mt-6 flex h-14 w-full max-w-xs items-center justify-center rounded-full text-[15px] font-extrabold text-white transition hover:bg-[var(--navy-hover)]"
            style={{ background: NAVY }}
          >
            Start a 7-day pact
          </Link>
          <p className="mt-4 text-[13px]" style={{ color: MUTED }}>
            Already have an account?{' '}
            <Link href="/auth/login" className="font-bold" style={{ color: NAVY }}>Sign in</Link>
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
