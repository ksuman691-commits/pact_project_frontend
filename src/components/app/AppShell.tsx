'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { mayBeSignedIn } from '@/lib/session';

const Top = dynamic(() => import('./AppTopParts'));
const Hosts = dynamic(() => import('./AppHostParts'));

/** Pages people read before they have an account. */
const READING = new Set(['/', '/about', '/android', '/terms', '/privacy']);

/**
 * What the app needs on this page. The app's own parts (tabs, chat, celebrations, camera
 * reminders) used to be sent to everyone, so the home page downloaded the whole app before
 * its button worked. Now they load only where they're used:
 *
 *   console              nothing
 *   home, about, legal   nothing, unless someone may be signed in on this browser
 *   sign-in pages        the session, the age check and the team's note (AppTop)
 *   everything else      all of it
 */
function useNeeds(): 'none' | 'top' | 'all' {
  const pathname = usePathname() || '/';
  // Read after the first paint, so it matches the server's HTML. Asked again on every page.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(mayBeSignedIn()), [pathname]);
  if (pathname === '/console' || pathname.startsWith('/console/')) return 'none';
  if (READING.has(pathname)) return signedIn ? 'all' : 'none';
  if (pathname.startsWith('/auth')) return signedIn ? 'all' : 'top';
  return 'all';
}

export function AppTop() {
  return useNeeds() === 'none' ? null : <Top />;
}

export function AppHosts() {
  return useNeeds() === 'all' ? <Hosts /> : null;
}
