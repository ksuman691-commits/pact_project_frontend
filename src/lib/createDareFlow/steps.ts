import type { DareDraft, DareFlowStep } from '@/types/createDareFlow';

/**
 * Three steps: Who (first since 26 Dec 2026; skipped when the flow was opened
 * from someone's profile, "Dare [Name]"), What (the dare and its rules, written
 * on the card), and Send: the reward and the slide to send. These used to be
 * seven screens; the live ticket at the top replaced the review list.
 */
export function resolveDareSteps(draft: DareDraft): DareFlowStep[] {
  const steps: DareFlowStep[] = [];
  if (!draft.recipientPreset) steps.push('recipients');
  steps.push('title', 'terms', 'success');
  return steps;
}

export const DARE_STEP_LABEL: Record<Exclude<DareFlowStep, 'success'>, string> = {
  title: 'What',
  recipients: 'Who',
  terms: 'Send',
};
