/**
 * Google hands out profile pictures as 96 px thumbnails ("…=s96-c"). The number is the size it
 * will send, so ask for what the screen needs. Photos people upload are left as they are.
 */
export function photoAtSize(url: string, px: number): string {
  try {
    const { hostname } = new URL(url)
    if (hostname !== 'googleusercontent.com' && !hostname.endsWith('.googleusercontent.com')) return url
  } catch {
    return url
  }
  return url.replace(/=s\d+(-c)?$/, `=s${px}$1`)
}
