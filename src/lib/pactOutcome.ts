import { finishRule } from '@/lib/finishRule'

/**
 * Did an ended pact count as finished? Completed, or at least 75% of its days posted,
 * rest days included (75% of its weeks or months for a weekly or monthly pact). On a pact you're in (made or joined) it's your own days that count
 * (my_days_completed / my_rest_days from the server); otherwise the creator's.
 */
export function isFinishedPact(pact: any): boolean {
  // The pact's own result is its creator's: you can join one they finish and never post.
  const joinedOnly = pact?.my_days_completed != null && pact?.role === 'participant'
  if (!joinedOnly && (pact?.status === 'completed' || pact?.outcome === 'completed')) return true
  const rule = finishRule(pact, { mine: true })
  return rule.done >= rule.needed
}
