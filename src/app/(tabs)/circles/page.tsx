import type { Metadata } from 'next';
import TabRoute from '@/components/tabs/TabRoute';

// A signed-in screen: named in the tab, kept out of search engines.
export const metadata: Metadata = {
  title: 'Circles',
  robots: { index: false, follow: false },
};

// The page itself is drawn by TabDeck (see the layout), so it can be swiped to.
export default function Page() {
  return <TabRoute />;
}
