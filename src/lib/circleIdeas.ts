/**
 * Ideas for a circle: names people can start one from. They aren't circles. Nobody owns
 * them, and whoever starts one owns that circle (owner's decision, 28 Dec 2026). They sit in
 * groups since 30 Dec 2026 (the owner's groups, Gym & yoga first). Shown in Find your people
 * and on New circle.
 *
 * `about` fills in "What it's for" and may add one safety line; New circle takes 140 characters.
 * The first idea of each group is the one New circle offers. Names with a year need the next
 * one every December, here and in GROUPS.
 */
export type CircleIdeaGroupId = 'gym' | 'exams' | 'hobby' | 'social' | 'jobs' | 'habits'

export interface CircleIdeaGroup {
  id: CircleIdeaGroupId
  name: string
  /** One short line under the name, about 35 characters at most. */
  line: string
}

export interface CircleIdea {
  id: string
  group: CircleIdeaGroupId
  emoji: string
  name: string
  about: string
  /** Extra words that should find it in search. */
  words: string
  /** Last day it's offered, YYYY-MM-DD on the phone's own calendar. */
  until?: string
}

const GROUPS: CircleIdeaGroup[] = [
  { id: 'gym', name: 'Gym & yoga 2027', line: 'Lift, stretch, run, walk' },
  { id: 'exams', name: 'UPSC & MBBS', line: 'Study hours, mocks, revision' },
  { id: 'hobby', name: 'New hobby', line: 'Guitar, drawing, cooking, a language' },
  { id: 'social', name: 'Social', line: 'Get out more, call home, volunteer' },
  { id: 'jobs', name: 'Jobs & networking', line: 'Job hunt, interviews, side projects' },
  { id: 'habits', name: 'Small habits', line: 'Money, calm, less screen time' },
]

const IDEAS: CircleIdea[] = [
  { id: 'gym-2027', group: 'gym', emoji: '🏋️', name: 'Gym 2027', about: 'Show up at the gym, all year. Rest days count. Stop if something hurts.', words: 'fitness workout lift weights strength getting fitter' },
  { id: 'yoga-2027', group: 'gym', emoji: '🧘', name: 'Yoga 2027', about: 'A little yoga, all year. Any style, any level. Stop if something hurts.', words: 'fitness stretch asana flexibility' },
  { id: 'running', group: 'gym', emoji: '🏃', name: 'Running', about: 'Any distance, any pace. Rest days count. Stop if something hurts.', words: 'fitness run jog marathon 5k' },
  { id: 'morning-walks', group: 'gym', emoji: '🚶', name: 'Morning walks', about: 'Out of the house and walking, every morning.', words: 'fitness walk walking steps' },
  { id: 'home-workouts', group: 'gym', emoji: '💪', name: 'Home workouts', about: 'No gym needed. A short workout at home. Stop if something hurts.', words: 'fitness workout exercise' },

  { id: 'upsc-2027', group: 'exams', emoji: '🏛️', name: 'UPSC 2027', about: 'UPSC exam prep: study hours, answer writing, mocks. No coaching promotion.', words: 'ias civil services study exams' },
  { id: 'mbbs', group: 'exams', emoji: '🩺', name: 'MBBS', about: 'Study hours, exam revision, postings. Never post patients or their details. No coaching promotion.', words: 'medical medicine doctor study exams' },
  { id: 'neet-pg', group: 'exams', emoji: '📚', name: 'NEET PG', about: 'NEET PG exam prep: study hours, question banks, mocks. No coaching promotion.', words: 'medical doctor study exams' },
  { id: 'cat', group: 'exams', emoji: '📈', name: 'CAT', about: 'CAT exam prep: study hours, sectionals, mocks. No coaching promotion.', words: 'mba iim study exams' },
  { id: 'gate', group: 'exams', emoji: '⚙️', name: 'GATE', about: 'GATE exam prep: study hours, past papers, mocks. No coaching promotion.', words: 'engineering mtech study exams' },
  { id: 'ca', group: 'exams', emoji: '🧾', name: 'CA', about: 'CA exam prep: study hours, articleship days, mocks. No coaching promotion.', words: 'chartered accountant study exams' },

  { id: 'guitar', group: 'hobby', emoji: '🎸', name: 'Guitar', about: 'A new hobby: a little guitar practice, often. Beginners welcome.', words: 'hobbies music instrument learn' },
  { id: 'drawing', group: 'hobby', emoji: '✏️', name: 'Drawing', about: 'A new hobby: draw something small and share it. Beginners welcome.', words: 'hobbies art sketch paint creative' },
  { id: 'cooking', group: 'hobby', emoji: '🍳', name: 'Cooking', about: 'A new hobby: cook something yourself and show the plate.', words: 'hobbies food recipes baking' },
  { id: 'photography', group: 'hobby', emoji: '📷', name: 'Photography', about: "A new hobby: take one photo you like. Ask before you post someone's face.", words: 'hobbies camera photos creative' },
  { id: 'a-new-language', group: 'hobby', emoji: '🗣️', name: 'A new language', about: 'A new hobby: any language, a few words or one lesson a day.', words: 'hobbies languages learning speaking english' },
  { id: 'reading', group: 'hobby', emoji: '📖', name: 'Reading', about: 'A new hobby: a few pages a day, any book.', words: 'hobbies read books' },
  { id: 'writing', group: 'hobby', emoji: '✍️', name: 'Writing', about: 'A new hobby: write something small and share it, if you like.', words: 'hobbies write journal poems blog creative' },

  { id: 'weekend-plans', group: 'social', emoji: '🎉', name: 'Weekend plans', about: 'Make one plan every weekend, and actually go.', words: 'social friends going out meet people' },
  { id: 'call-home', group: 'social', emoji: '📞', name: 'Call home', about: 'Call your parents, or someone you miss. A little, often.', words: 'social family parents friends' },
  { id: 'volunteering', group: 'social', emoji: '🤝', name: 'Volunteering', about: 'Give a little time to someone who needs it.', words: 'social volunteer seva help ngo' },
  { id: 'new-in-the-city', group: 'social', emoji: '🏙️', name: 'New in the city', about: 'Just moved? Explore and meet people. Meet in public places first.', words: 'social friends moved explore meet people' },

  { id: 'job-hunt-2027', group: 'jobs', emoji: '💼', name: 'Job hunt 2027', about: 'Applications, calls, follow-ups. Never pay anyone for a job.', words: 'jobs career resume switch placement' },
  { id: 'interview-prep', group: 'jobs', emoji: '🎯', name: 'Interview prep', about: 'Job interviews: practise a little every day.', words: 'jobs career interviews coding placement' },
  { id: 'networking', group: 'jobs', emoji: '👋', name: 'Networking', about: 'Say hello to one new person in your field. No selling.', words: 'jobs career connections network' },
  { id: 'side-project', group: 'jobs', emoji: '🛠️', name: 'Side project', about: 'Build a little and show it, after work or college.', words: 'jobs building something coding app' },
  { id: 'startup', group: 'jobs', emoji: '🚀', name: 'Startup', about: 'Building a company? Ship a little and show it.', words: 'jobs building something founder business' },

  { id: 'january-2027', group: 'habits', emoji: '🎆', name: 'January 2027', about: 'One promise for January, kept together all month.', words: 'new year resolution habits', until: '2027-01-31' },
  { id: 'money-and-saving', group: 'habits', emoji: '💰', name: 'Money and saving', about: 'One money habit at a time. No buy or sell tips; nothing here is financial advice.', words: 'budget savings habits' },
  { id: 'mind-and-calm', group: 'habits', emoji: '🌿', name: 'Mind and calm', about: "Meditate, journal, or walk without your phone. This isn't therapy or medical advice.", words: 'meditation meditate journal calmer habits' },
  { id: 'less-screen-time', group: 'habits', emoji: '📵', name: 'Less screen time', about: 'Post your screen time, or what you did instead.', words: 'phone digital detox habits' },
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

/** The same ideas in their groups, in order. A group with nothing left to offer is left out. */
export function groupCircleIdeas(ideas: CircleIdea[]): (CircleIdeaGroup & { ideas: CircleIdea[] })[] {
  return GROUPS.map((group) => ({ ...group, ideas: ideas.filter((idea) => idea.group === group.id) })).filter((group) => group.ideas.length > 0)
}

export function circleIdeaById(id: string | null | undefined): CircleIdea | null {
  return circleIdeas().find((idea) => idea.id === id) ?? null
}

export function circleIdeaByName(name: string): CircleIdea | null {
  return circleIdeas().find((idea) => sameCircleName(idea.name, name)) ?? null
}

/** Ideas with a word that starts with what was typed: "fit" finds Gym 2027. */
export function matchCircleIdeas(ideas: CircleIdea[], term: string): CircleIdea[] {
  const t = tidy(term)
  if (t.length < 2) return []
  return ideas.filter((idea) => ` ${tidy(`${idea.name} ${idea.words}`)}`.includes(` ${t}`))
}
