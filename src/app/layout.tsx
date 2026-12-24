import AppBanner from '@/components/app/AppBanner';
import AppPullToRefresh from '@/components/AppPullToRefresh';
import AppOnly from '@/components/AppOnly';
import '@/styles/globals.css';
import type { Metadata, Viewport } from 'next';
import { Inter_Tight } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import AuthInitializer from '@/components/AuthInitializer';
import ProfileTimezoneSync from '@/components/ProfileTimezoneSync';
import AgeVerificationGate from '@/components/AgeVerificationGate';
import NotificationRealtimeBridge from '@/components/NotificationRealtimeBridge';
import InAppNavigationTracker from '@/components/InAppNavigationTracker';
import QueryProvider from '@/providers/QueryProvider';
import BottomNav from '@/components/BottomNav';
import ReminderPrompt from '@/components/ReminderPrompt';
import CelebrationHost from '@/components/celebrations/CelebrationHost';
import DareOnHost from '@/components/celebrations/DareOnHost';
import AppUpdater from '@/components/AppUpdater';
import PactFinishedHost from '@/components/celebrations/PactFinishedHost';
import AppSplash from '@/components/brand/AppSplash';
import { SITE_URL } from '@/lib/siteUrl';
import { DESCRIPTION, HOME_TITLE, PROMISE } from '@/lib/brand';
import SkipLink from '@/components/SkipLink';

// "Classic" redesign type system v2 — ONE family site-wide (Inter Tight),
// used for every role (headings, body, buttons, nav, the wordmark logo).
// Kept under the pre-existing --font-pact-* variable names so every
// .pact-flow surface (create-pact/create-circle wizards) inherits it
// automatically without needing per-component edits.
const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-pact-display',
});

export const metadata: Metadata = {
  // Each page names itself ("Sign in · CirclePact"); pages without a title of their own
  // fall back to the home title. Signed-in screens set their own titles too, so tabs and
  // history read well (site review, 21 Dec 2026).
  title: { default: HOME_TITLE, template: '%s · CirclePact' },
  description: DESCRIPTION,
  applicationName: 'CirclePact',
  // Renders <link rel="manifest" href="/manifest.json"> in <head>.
  manifest: '/manifest.json',
  // Absolute URLs for link previews and canonical links: always the public address (circlepact.com).
  metadataBase: new URL(SITE_URL),
  openGraph: {
    siteName: 'CirclePact',
    title: HOME_TITLE,
    description: PROMISE,
    type: 'website',
    locale: 'en_IN',
  },
  twitter: { card: 'summary_large_image', title: HOME_TITLE, description: PROMISE },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#F4EFE4',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="bg-paper">
      <body
        className={`${interTight.variable} font-sans bg-paper text-ink antialiased`}
      >
        <SkipLink />
        <QueryProvider>
          <InAppNavigationTracker />
          <AppOnly>
            <AuthInitializer />
            <ProfileTimezoneSync />
            <AgeVerificationGate />
            <NotificationRealtimeBridge />
            <AppBanner />
          </AppOnly>
          <AppPullToRefresh>{children}</AppPullToRefresh>
          <AppOnly>
            <BottomNav />
            <AppUpdater />
            <CelebrationHost />
            <DareOnHost />
            <PactFinishedHost />
            <AppSplash />
            <ReminderPrompt />
          </AppOnly>
          {/* Short messages: a pill above the bottom tabs, so it never covers a page's title or Save.
              While a sheet is open they show at the top instead (globals.css, .cp-toasts). */}
          <Toaster
            position="bottom-center"
            containerClassName="cp-toasts"
            toastOptions={{
              style: {
                background: 'var(--ink)',
                color: '#FFFFFF',
                borderRadius: '24px',
                padding: '8px 16px',
                minHeight: '48px',
                fontFamily: 'var(--font-pact-display), sans-serif',
                fontSize: '15px',
                fontWeight: 600,
                boxShadow: '0 8px 24px rgba(15,16,20,0.28)',
              },
              success: { iconTheme: { primary: '#4ADE80', secondary: '#17181D' } },
              error: { iconTheme: { primary: '#FF8A80', secondary: '#17181D' } },
            }}
          />
        </QueryProvider>
      </body>
    </html>
  );
}
