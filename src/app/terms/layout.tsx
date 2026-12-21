import type { Metadata } from 'next';
import { pageSocial } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'The rules for using CirclePact: who can join, what you can post, money between people, and your rights.',
  alternates: { canonical: '/terms' },
  ...pageSocial('Terms of Service · CirclePact', 'The rules for using CirclePact: who can join, what you can post, money between people, and your rights.', '/terms'),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
