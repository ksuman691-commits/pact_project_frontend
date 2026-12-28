import type { Metadata } from 'next';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import AndroidDownload from '@/components/site/AndroidDownload';
import { pageSocial } from '@/lib/brand';

const ABOUT = 'Download CirclePact for your Android phone and open your pacts full screen from your Home screen.';

export const metadata: Metadata = {
  title: 'Android app',
  description: ABOUT,
  alternates: { canonical: '/android' },
  ...pageSocial('CirclePact for Android', ABOUT, '/android'),
};

const STEPS = [
  { title: 'Tap Download for Android', body: 'Use Chrome. If it asks whether to keep the file, tap Download anyway.' },
  { title: 'Open the file', body: 'Tap Open when the download finishes, or find CirclePact.apk in your Downloads.' },
  { title: 'Allow Chrome to install it', body: 'Your phone may ask the first time. Tap Settings, turn on Allow from this source, then go back.' },
  { title: 'Tap Install', body: 'Open CirclePact and sign in with the same Google account. Your pacts and streaks are already there.' },
];

const NOTES = [
  { title: 'Have an older CirclePact app?', body: 'Remove it first, or you’ll have two. Nothing in your account is lost.' },
  { title: 'Why does my phone show a warning?', body: 'Android warns about any app that doesn’t come from the Play Store. Only download CirclePact from circlepact.com, never from a file someone sends you.' },
  { title: 'Will I need to update it?', body: 'Hardly ever. New features show up in the app by themselves.' },
  { title: 'Rather not download anything?', body: 'Open circlepact.com in Chrome, tap ⋮, then Add to Home screen. It opens the same way.' },
];

/** circlepact.com/android: the download, and how to install an app from outside the Play Store. */
export default function AndroidPage() {
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <SiteHeader sections={false} />
      <main id="main" className="mx-auto max-w-3xl px-5 pb-16 pt-12">
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">Android app</p>
        <h1 className="mt-2 text-balance text-[30px] font-extrabold leading-[1.08] tracking-tight md:text-[38px]">
          CirclePact on your Home screen
        </h1>
        <p className="mb-7 mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--muted)]">
          The same CirclePact, full screen and one tap away.
        </p>
        <AndroidDownload />

        <h2 className="mt-14 text-[19px] font-extrabold tracking-tight">How to install it on Android</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3.5 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] p-5">
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-[13px] font-extrabold text-white">{i + 1}</span>
              <div>
                <h3 className="text-[14.5px] font-extrabold">{s.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className="mt-14 text-[19px] font-extrabold tracking-tight">Good to know</h2>
        <dl className="mt-5 divide-y divide-[var(--hairline)] rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] px-5">
          {NOTES.map((n) => (
            <div key={n.title} className="py-4">
              <dt className="text-[14px] font-bold">{n.title}</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">{n.body}</dd>
            </div>
          ))}
        </dl>
      </main>
      <SiteFooter />
    </div>
  );
}
