import Link from 'next/link';
import LogoMark from '@/components/LogoMark';

/**
 * The top bar of the public pages (home, about): the logo, and a <nav> with section
 * links on wider screens, Sign in, and a start button once there's room for it.
 */
export default function SiteHeader({ sections = true }: { sections?: boolean }) {
  return (
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 pt-5">
      <Link href="/" aria-label="CirclePact home" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)]">
        <LogoMark size={19} />
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1">
        {sections && (
          <ul className="mr-2 hidden items-center gap-1 md:flex">
            <li><Link href="/#how-it-works" className="rounded-full px-3 py-2 text-[13px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]">How it works</Link></li>
            <li><Link href="/#privacy" className="rounded-full px-3 py-2 text-[13px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]">Privacy</Link></li>
            <li><Link href="/#questions" className="rounded-full px-3 py-2 text-[13px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]">Questions</Link></li>
          </ul>
        )}
        <Link href="/auth/login" className="rounded-full px-4 py-2 text-[13px] font-bold text-[var(--navy)] hover:bg-[var(--card)]">
          Sign in
        </Link>
        <Link
          href="/auth/register"
          className="hidden h-10 items-center rounded-full bg-[var(--navy)] px-5 text-[13px] font-bold text-white hover:bg-[var(--navy-hover)] sm:inline-flex"
        >
          Get started
        </Link>
      </nav>
    </header>
  );
}
