import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { SITE_URL } from '@/lib/siteUrl';

/**
 * /robots.txt. Search engines may read the public pages (home, about, sign-up, terms,
 * privacy). The API, the console and screens that are never shared are off limits, and
 * the console address is closed entirely. Anything people share (profiles, pacts, dares,
 * circle invites) stays crawlable so link previews work, and carries its own noindex tag.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = ((await headers()).get('host') || '').split(':')[0].toLowerCase();
  const consoleHost = process.env.NEXT_PUBLIC_CONSOLE_HOST?.toLowerCase();
  if (consoleHost && host === consoleHost) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/console',
        '/feed',
        '/home',
        '/profile',
        '/pacts/create',
        '/circles/create',
        '/notifications',
        '/requests',
        '/onboarding',
        '/consent',
        '/verify-age',
        '/auth/paused',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
