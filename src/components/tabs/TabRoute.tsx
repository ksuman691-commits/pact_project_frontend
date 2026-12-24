/**
 * What a tab's route draws: nothing but its own top edge. TabDeck draws the page. The edge has to
 * be a real element, because Next scrolls to the route's first element when a tab is tapped.
 */
export default function TabRoute() {
  return <div aria-hidden="true" className="h-0" />;
}
