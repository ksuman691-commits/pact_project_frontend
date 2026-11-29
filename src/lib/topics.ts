/** Pact topics, cleaned the same way as the server (backend app/services/topics.py):
 * lower case, letters and digits only, any script, at most 32 characters. */

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'every', 'each', 'day', 'days', 'daily', 'week', 'weeks', 'month',
  'my', 'to', 'of', 'in', 'on', 'at', 'by', 'be', 'is', 'it', 'do', 'get', 'go', 'me', 'we', 'our',
  'you', 'your', 'this', 'that', 'will', 'want', 'more', 'less', 'start', 'keep', 'make', 'finally',
  'just', 'one', 'two', 'three', 'min', 'mins', 'minutes', 'pact', 'challenge', 'habit', 'times', 'time',
  'morning', 'evening', 'night', 'nights', 'after', 'before',
])

export function cleanTopic(raw: string | null | undefined): string | null {
  if (!raw) return null
  const text = raw.normalize('NFC').trim().replace(/^#+/, '').toLowerCase()
  const slug = Array.from(text)
    .filter((ch) => /[\p{L}\p{N}\p{M}]/u.test(ch))
    .join('')
    .slice(0, 32)
  return slug.length >= 2 ? slug : null
}

/** A few topic ideas from the pact's own words ("Learn Tamil every day" → tamil, learn). */
export function suggestTopicsFrom(title: string): string[] {
  if (!title) return []
  const words = title
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w) && !/^\d+$/.test(w))
  return Array.from(new Set(words)).slice(0, 4)
}
