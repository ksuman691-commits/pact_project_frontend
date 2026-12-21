/**
 * The words CirclePact uses about itself, in one place, so the site, the app,
 * link previews and the Home Screen app all say the same thing (site review, 21 Dec 2026).
 *
 *   TAGLINE       the short line under the logo
 *   PROMISE       the full hero line
 *   DESCRIPTION   one sentence for search results and link previews
 *
 * The logo is always <LogoMark /> (the red mark with one slice missing, then the
 * wordmark). The dark disc version is the app icon only.
 */
export const BRAND_NAME = 'CirclePact'
export const TAGLINE = 'Say it. Show it.'
export const PROMISE = 'Say it. Show it. Your circle keeps you honest.'
export const DESCRIPTION =
  'Make a pact to do one thing every day, post a photo as proof, and let your friends keep you honest. Free, for people 18 and over.'
/** The home page's title in search results and browser tabs. */
export const HOME_TITLE = 'CirclePact: daily pacts with friends who keep you honest'

/**
 * Open Graph and X card fields for a public page. A page that sets its own openGraph
 * loses the site's preview picture (app/opengraph-image.tsx) unless it names it again,
 * so every public page uses this.
 */
export function pageSocial(title: string, description: string, url: string) {
  const images = [{ url: '/opengraph-image', width: 1200, height: 630, alt: `CirclePact: ${PROMISE}` }]
  return {
    openGraph: { title, description, url, siteName: BRAND_NAME, type: 'website' as const, locale: 'en_IN', images },
    twitter: { card: 'summary_large_image' as const, title, description, images: images.map((i) => i.url) },
  }
}
