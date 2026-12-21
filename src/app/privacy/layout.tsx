import type { Metadata } from 'next';
import { pageSocial } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What CirclePact collects, why, who sees it, how long it is kept, and how to see, correct or delete your data.',
  alternates: { canonical: '/privacy' },
  ...pageSocial('Privacy Policy · CirclePact', 'What CirclePact collects, why, who sees it, how long it is kept, and how to see, correct or delete your data.', '/privacy'),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
