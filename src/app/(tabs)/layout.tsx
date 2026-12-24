import TabDeck from '@/components/tabs/TabDeck';

/**
 * Home, Circles, Pacts and Dares sit side by side in one deck, so a sideways swipe glides
 * between them. The deck lives in the layout because a layout stays put while its pages change;
 * it goes away, like any page, when you open a pact, a circle or a dare.
 */
export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <TabDeck />
    </>
  );
}
