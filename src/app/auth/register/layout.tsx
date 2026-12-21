import type { Metadata } from 'next';
import { pageSocial } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Create your account',
  description: 'Join CirclePact free with Google. Make a pact, post a photo each day, and let your circle keep you honest.',
  alternates: { canonical: '/auth/register' },
  ...pageSocial('Create your account · CirclePact', 'Join CirclePact free with Google. Make a pact, post a photo each day, and let your circle keep you honest.', '/auth/register'),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
