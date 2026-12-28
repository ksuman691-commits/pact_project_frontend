import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteUrl';
import { PRIVACY_UPDATED } from '@/content/privacy';
import { TERMS_UPDATED } from '@/content/terms';

/** The dates on the legal pages ("15 December 2026"), or today if one can't be read. */
function day(text: string): Date {
  const d = new Date(`${text} UTC`);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

/** /sitemap.xml: the public pages only. People's pages stay out of search engines. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/android`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/auth/register`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/terms`, lastModified: day(TERMS_UPDATED), changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified: day(PRIVACY_UPDATED), changeFrequency: 'yearly', priority: 0.3 },
  ];
}
