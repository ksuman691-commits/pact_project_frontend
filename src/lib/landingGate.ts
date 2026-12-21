export const HIDE_ID = 'cp-hide-landing'

/**
 * Runs before the page paints. If this browser may be signed in, it hides the landing
 * page so a signed-in person doesn't see it flash before the feed. Everyone else (and
 * search engines and link previews, which read the HTML) gets the full page at once.
 */
export const HIDE_IF_SIGNED_IN = `try{var s=localStorage;if(s.getItem('access_token')||s.getItem('refresh_token')||s.getItem('cp:session')){var e=document.createElement('style');e.id='${HIDE_ID}';e.textContent='#cp-landing{visibility:hidden}';document.head.appendChild(e)}}catch(_){}`
