import type { Metadata } from 'next'
import HomeGate from '@/components/landing/HomeGate'
import Landing from '@/components/landing/Landing'
import { HIDE_IF_SIGNED_IN } from '@/lib/landingGate'
import { fetchOpenCircles } from '@/lib/openCircles'
import { APP_FAQ, MONEY_FAQ } from '@/components/landing/faq'
import { BRAND_NAME, DESCRIPTION, HOME_TITLE, PROMISE, pageSocial } from '@/lib/brand'
import { SITE_URL } from '@/lib/siteUrl'
import { COMPANY } from '@/content/company'

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  alternates: { canonical: '/' },
  ...pageSocial(HOME_TITLE, PROMISE, '/'),
}

// The open circles on the page are refreshed every 10 minutes.
export const revalidate = 600

/** What search engines read about CirclePact: the organisation, the site, the app and the questions. */
function structuredData() {
  const faq = [...MONEY_FAQ, ...APP_FAQ]
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: BRAND_NAME,
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/icons/icon-512.png`,
        // The official accounts, once their links are set.
        ...(Object.values(COMPANY.social).some(Boolean) ? { sameAs: Object.values(COMPANY.social).filter(Boolean) } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: BRAND_NAME,
        url: `${SITE_URL}/`,
        inLanguage: 'en-IN',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'WebApplication',
        name: BRAND_NAME,
        url: `${SITE_URL}/`,
        description: DESCRIPTION,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Any (works in the browser)',
        browserRequirements: 'Requires JavaScript',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  }
}

export default async function HomePage() {
  const circles = await fetchOpenCircles()
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: HIDE_IF_SIGNED_IN }} />
      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped, so nothing in it can close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, '\\u003c') }}
      />
      <HomeGate>
        <Landing circles={circles} />
      </HomeGate>
    </>
  )
}
