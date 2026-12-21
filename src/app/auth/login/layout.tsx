import type { Metadata } from 'next';
import { pageSocial } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to CirclePact with Google.',
  alternates: { canonical: '/auth/login' },
  ...pageSocial('Sign in · CirclePact', 'Sign in to CirclePact with Google.', '/auth/login'),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
