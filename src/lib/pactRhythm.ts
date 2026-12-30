// How often a pact asks for a post, in plain words. New pact and the pact page both say it from
// here, so what you agree to is what you see later (tester feedback, 26 Dec 2026: "do I need to
// upload every week or what is it?").
import { finishRule, pactWindow, spanOf, unitWord, type FinishRule, type Per } from '@/lib/finishRule'
import type { Frequency } from '@/lib/pactSentence'

/** What each choice on New pact means: its window, and what the server calls it. */
const KIND: Record<Frequency, { per: Per; api: 'daily' | 'weekly' | 'monthly' }> = {
  'Every day': { per: false, api: 'daily' },
  'Every week': { per: 'week', api: 'weekly' },
  'Every month': { per: 'month', api: 'monthly' },
}

export const perOfFrequency = (frequency: Frequency): Per => KIND[frequency].per
export const apiFrequency = (frequency: Frequency) => KIND[frequency].api

/** "One post a week". */
export const rhythmOf = (frequency: Frequency): string => `One post a ${KIND[frequency].per || 'day'}`

/** "Post in 9 of the 12 weeks to finish. Extra posts are fine." */
export function rhythmFinish(rule: FinishRule): string {
  const at = rule.unit === 'day' ? 'on' : 'in'
  const goal =
    rule.total <= 1
      ? 'Post once to finish.'
      : rule.needed >= rule.total
        ? `Post ${at} ${rule.total === 2 ? 'both' : `all ${rule.total}`} ${unitWord(rule.total, rule.unit)} to finish.`
        : `Post ${at} ${rule.needed} of the ${rule.total} ${unitWord(rule.total, rule.unit)} to finish.`
  return rule.unit === 'day' ? goal : rule.unit === 'week' ? `${goal} Extra posts are fine.` : `${goal} A month is 30 days.`
}

/** For a pact still being written. */
export function rhythmPlan(frequency: Frequency, days: number): { title: string; body: string } {
  const rule = finishRule({ proof_submission_frequency: apiFrequency(frequency), duration_days: days })
  return { title: `${rhythmOf(frequency)}, for ${rule.total} ${unitWord(rule.total, rule.unit)}`, body: rhythmFinish(rule) }
}

/** "4 weeks", "3 months", "30 days"; days when it isn't whole weeks or months. */
export function lengthOf(days: number, per: Per): string {
  const span = spanOf(per)
  return days % span === 0 ? `${days / span} ${unitWord(days / span, per || 'day')}` : `${days} days`
}

/** "Monthly · 3 months". */
export const rhythmShort = (per: Per, days: number): string => `${per === 'month' ? 'Monthly' : per ? 'Weekly' : 'Daily'} · ${lengthOf(days, per)}`

/** Days left in the week or month `day` is in, today included; the pact's end can cut it short. */
export const daysLeftIn = (day: number, totalDays: number, per: Per): number => Math.max(1, Math.min((pactWindow(day, per) + 1) * spanOf(per), totalDays) - day + 1)
