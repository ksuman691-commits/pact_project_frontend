// How often a pact asks for a post, in plain words. New pact and the pact page both say it from
// here, so what you agree to is what you see later (tester feedback, 26 Dec 2026: "do I need to
// upload every week or what is it?").
import { finishRule, pactWeek, unitWord, type FinishRule } from '@/lib/finishRule'
import type { Frequency } from '@/lib/pactSentence'

const EACH: Record<Frequency, string> = {
  'Every day': 'One post a day',
  'Every morning': 'One post every morning',
  'Every night': 'One post every night',
  'Every week': 'One post a week',
}

/** "One post a week". */
export const rhythmOf = (frequency: Frequency): string => EACH[frequency]

/** "Post in 9 of the 12 weeks to finish. Extra posts are fine." */
export function rhythmFinish(rule: FinishRule): string {
  const at = rule.unit === 'week' ? 'in' : 'on'
  const goal =
    rule.total <= 1
      ? 'Post once to finish.'
      : rule.needed >= rule.total
        ? `Post ${at} ${rule.total === 2 ? 'both' : `all ${rule.total}`} ${unitWord(rule.total, rule.unit)} to finish.`
        : `Post ${at} ${rule.needed} of the ${rule.total} ${unitWord(rule.total, rule.unit)} to finish.`
  return rule.unit === 'week' ? `${goal} Extra posts are fine.` : goal
}

/** For a pact still being written. */
export function rhythmPlan(frequency: Frequency, days: number): { title: string; body: string } {
  const rule = finishRule({ proof_submission_frequency: frequency === 'Every week' ? 'weekly' : 'daily', duration_days: days })
  return { title: `${EACH[frequency]}, for ${rule.total} ${unitWord(rule.total, rule.unit)}`, body: rhythmFinish(rule) }
}

/** Days left in the pact week `day` is in, today included; the pact's end can cut it short. */
export const daysLeftInWeek = (day: number, totalDays: number): number => Math.max(1, Math.min((pactWeek(day) + 1) * 7, totalDays) - day + 1)
