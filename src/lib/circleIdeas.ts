/**
 * Ideas for a circle: names people can start one from. They aren't circles. Nobody owns
 * them, and whoever starts one owns that circle (owner's decision, 28 Dec 2026; the eleven
 * were picked on 20 Dec). Shown in Find your people and on New circle.
 *
 * Keep them crisp: `line` is what people read, about 35 characters at most. `about` fills in
 * "What it's for" and may add one safety line; New circle takes 140 characters.
 * The order matters: only the first few show before "Show all". Don't lead with fitness.
 */
export interface CircleIdea {
  id: string
  emoji: string
  name: string
  line: string
  about: string
  /** Extra words that should find it in search. */
  words: string
  /** Last day it's offered, YYYY-MM-DD on the phone's own calendar. */
  until?: string
}

const IDEAS: CircleIdea[] = [
  { id: 'january-2027', emoji: '🎆', name: 'January 2027', line: 'One promise, all month.', about: 'One promise for January, kept together all month.', words: 'new year resolution', until: '2027-01-31' },
  { id: 'first-pact', emoji: '🌱', name: 'First pact', line: 'Your first 7 days, not alone.', about: 'New here? Do your first 7-day pact with others.', words: 'beginner starter' },
  { id: 'exam-season', emoji: '📚', name: 'Exam season', line: 'Study hours, mocks, revision.', about: 'For 18+. Post your study hours, mocks and revision. No coaching promotion.', words: 'exams study upsc cat gate' },
  { id: 'building-something', emoji: '🛠️', name: 'Building something', line: 'Ship a little. Show it.', about: 'Apps, side projects, a startup. Ship a little and show it.', words: 'startup coding app project' },
  { id: 'learning-a-language', emoji: '🗣️', name: 'Learning a language', line: 'A few words a day.', about: 'Any language. A few words or one lesson a day.', words: 'languages speaking' },
  { id: 'writing-and-making', emoji: '✍️', name: 'Writing and making things', line: 'Make something small. Share it.', about: 'Writing, drawing, music, photos, crafts. Make something small and share it.', words: 'art draw music craft creative' },
  { id: 'less-screen-time', emoji: '📵', name: 'Less screen time', line: 'Phone down. Show what you did.', about: 'Post your screen time, or what you did instead.', words: 'phone digital detox' },
  { id: 'getting-fitter', emoji: '🏃', name: 'Getting fitter', line: 'Move a little, your way.', about: 'Walk, yoga, gym, sport: move a little, your way. Rest days count. Stop if something hurts.', words: 'fitness gym walk run yoga workout' },
  { id: 'mind-and-calm', emoji: '🧘', name: 'Mind and calm', line: 'Ten quiet minutes a day.', about: "Meditate, journal, or walk without your phone. This isn't therapy or medical advice.", words: 'meditation meditate journal calmer' },
  { id: 'money-and-saving', emoji: '💰', name: 'Money and saving', line: 'One money habit at a time.', about: 'One money habit at a time. No buy or sell tips; nothing here is financial advice.', words: 'budget savings' },
  { id: 'weight-loss', emoji: '🚶', name: 'Weight loss, at your own pace', line: 'Habits, not the scale.', about: 'Habits, not the scale. Keep weights and calories out of posts. Check with a doctor before you start.', words: 'healthy' },
]

/** Two circle names are the same if only capitals or spaces differ. */
export const sameCircleName = (a: string, b: string) => tidy(a) === tidy(b)

function tidy(name: string): string {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function localDay(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** The ideas on offer today. */
export function circleIdeas(now: Date = new Date()): CircleIdea[] {
  const today = localDay(now)
  return IDEAS.filter((idea) => !idea.until || today <= idea.until)
}

export function circleIdeaById(id: string | null | undefined): CircleIdea | null {
  return circleIdeas().find((idea) => idea.id === id) ?? null
}

export function circleIdeaByName(name: string): CircleIdea | null {
  return circleIdeas().find((idea) => sameCircleName(idea.name, name)) ?? null
}

/** Ideas with a word that starts with what was typed: "fit" finds Getting fitter. */
export function matchCircleIdeas(ideas: CircleIdea[], term: string): CircleIdea[] {
  const t = tidy(term)
  if (t.length < 2) return []
  return ideas.filter((idea) => ` ${tidy(`${idea.name} ${idea.words}`)}`.includes(` ${t}`))
}
