import Link from 'next/link';
import LogoMark from '@/components/LogoMark';
import { COMPANY, copyrightLine } from '@/content/company';
import { PROMISE } from '@/lib/brand';

const SOCIAL: { key: keyof typeof COMPANY.social; label: string }[] = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'x', label: 'X' },
  { key: 'linkedin', label: 'LinkedIn' },
];

/**
 * The footer of the public pages. Contact and social links appear once they're filled in
 * src/content/company.ts; until then they're left out rather than shown empty.
 */
export default function SiteFooter() {
  const social = SOCIAL.filter((s) => COMPANY.social[s.key]);
  const link = 'text-[13px] text-[var(--muted)] hover:text-[var(--ink)] hover:underline';
  return (
    <footer className="border-t border-[var(--hairline)] bg-[var(--card)] px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-10">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-1">
          <LogoMark size={18} />
          <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[var(--muted)]">{PROMISE}</p>
        </div>
        <nav aria-label="Product">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">Product</h2>
          <ul className="mt-3 space-y-2">
            <li><Link href="/#how-it-works" className={link}>How it works</Link></li>
            <li><Link href="/#privacy" className={link}>Privacy and safety</Link></li>
            <li><Link href="/#questions" className={link}>Questions</Link></li>
            <li><Link href="/android" className={link}>Android app</Link></li>
            <li><Link href="/auth/register" className={link}>Create an account</Link></li>
          </ul>
        </nav>
        <nav aria-label="Company">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">Company</h2>
          <ul className="mt-3 space-y-2">
            <li><Link href="/about" className={link}>About</Link></li>
            {COMPANY.supportEmail && (
              <li><a href={`mailto:${COMPANY.supportEmail}`} className={link}>Contact</a></li>
            )}
            {social.map((s) => (
              <li key={s.key}><a href={COMPANY.social[s.key]} target="_blank" rel="noopener noreferrer" className={link}>{s.label}</a></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">Legal</h2>
          <ul className="mt-3 space-y-2">
            <li><Link href="/terms" className={link}>Terms of Service</Link></li>
            <li><Link href="/privacy" className={link}>Privacy Policy</Link></li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto mt-10 max-w-5xl text-[12.5px] text-[var(--muted)]">{copyrightLine()} · Made in India</p>
    </footer>
  );
}
