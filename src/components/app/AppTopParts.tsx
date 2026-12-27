'use client';

import AuthInitializer from '@/components/AuthInitializer';
import AgeVerificationGate from '@/components/AgeVerificationGate';
import AppBanner from '@/components/app/AppBanner';
import MovedNotice from '@/components/app/MovedNotice';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/store/auth';

// Most lists (your circles, dares, notifications, feed) are cached without saying whose they
// are. Signing out only cleared the user, so the next person to sign in on the same phone saw
// the last person's lists until each one refetched. Whoever leaves takes the cache with them.
if (typeof window !== 'undefined') {
  useAuthStore.subscribe((state, previous) => {
    if (previous.user?.id != null && state.user?.id !== previous.user.id) queryClient.clear();
  });
}

/** The parts of the app that sit above the page: the session, the age check, the way to the new address, the team's note. */
export default function AppTopParts() {
  return (
    <>
      <AuthInitializer />
      <AgeVerificationGate />
      <MovedNotice />
      <AppBanner />
    </>
  );
}
