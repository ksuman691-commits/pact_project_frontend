/**
 * The company's public contact details, shown in the site footer, on /about and on the
 * 404 page. Fill these in when the company is formed, together with the [brackets] in
 * terms.ts and privacy.ts (`node scripts/check-legal-placeholders.mjs` lists what's left).
 *
 * Anything left empty is simply not shown: the footer has no Contact link until
 * SUPPORT_EMAIL is set, and no social icons until their links are set.
 */
export const COMPANY = {
  /** The registered company name, e.g. "CirclePact Technologies Private Limited". */
  legalName: '',
  /** Where people write for help: shown as "Contact" in the footer and on /about. */
  supportEmail: '',
  /** Data requests and privacy questions (DPDP). Shown on /about when set. */
  privacyEmail: '',
  /** Shown in the footer, in Edit profile (Instagram) and to search engines. Full links, e.g. "https://instagram.com/circlepact". */
  social: {
    instagram: 'https://www.instagram.com/circlepact/',
    x: '',
    linkedin: '',
  },
} as const;

/** "© 2026 CirclePact Technologies Private Limited", or "© 2026 CirclePact" until the name is set. */
export function copyrightLine(year = new Date().getFullYear()): string {
  return `© ${year} ${COMPANY.legalName || 'CirclePact'}`;
}
