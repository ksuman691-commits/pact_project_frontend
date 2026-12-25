'use client';

import AppUpdater from '@/components/AppUpdater';
import BottomNav from '@/components/BottomNav';
import NotificationRealtimeBridge from '@/components/NotificationRealtimeBridge';
import ProfileTimezoneSync from '@/components/ProfileTimezoneSync';
import ReminderPrompt from '@/components/ReminderPrompt';
import AppSplash from '@/components/brand/AppSplash';
import CelebrationHost from '@/components/celebrations/CelebrationHost';
import DareOnHost from '@/components/celebrations/DareOnHost';
import PactFinishedHost from '@/components/celebrations/PactFinishedHost';

/** The parts of the app that sit around every signed-in screen. */
export default function AppHostParts() {
  return (
    <>
      <NotificationRealtimeBridge />
      <ProfileTimezoneSync />
      <BottomNav />
      <AppUpdater />
      <CelebrationHost />
      <DareOnHost />
      <PactFinishedHost />
      <AppSplash />
      <ReminderPrompt />
    </>
  );
}
