'use client';

/**
 * "Skip to content" for keyboard and screen-reader users: the first thing Tab reaches on
 * every page. It moves focus to the page's <main>, so it works on any screen that has one.
 */
export default function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(event) => {
        // Not a neighbouring tab's: those wait beside the open page, hidden (TabDeck).
        const main = document.getElementById('main') || Array.from(document.querySelectorAll('main')).find((el) => el.getClientRects().length > 0);
        if (!main) return;
        event.preventDefault();
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        main.focus();
        main.scrollIntoView({ block: 'start' });
      }}
      className="sr-only fixed left-3 top-3 z-[1000] rounded-full bg-[var(--navy)] px-4 py-2.5 text-[13px] font-bold text-[var(--card)] focus:not-sr-only focus:outline-none focus:ring-2 focus:ring-[var(--navy)]"
    >
      Skip to content
    </a>
  );
}
