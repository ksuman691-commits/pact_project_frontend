import type { Metadata } from 'next';

// A signed-in screen: named in the tab, kept out of search engines.
export const metadata: Metadata = {
  title: 'Your date of birth',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
