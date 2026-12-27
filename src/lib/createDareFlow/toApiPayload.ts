import type { DareDraft } from '@/types/createDareFlow';

export const REWARD_MAX = 500;

/**
 * complete_by is respond_by plus the completion window. The server treats the
 * gap between the two as "time to do it" and restarts that clock the moment
 * the dare is accepted, so someone who accepts late still gets the full window.
 * One call per person: each recipient gets their own dare.
 */
export function dareDraftToApiPayload(draft: DareDraft, recipientId: number) {
  const respondAt = Date.now() + draft.respondByHours * 60 * 60 * 1000;
  const payload: Record<string, unknown> = {
    title: draft.title.trim(),
    description: draft.description.trim(),
    respond_by: new Date(respondAt).toISOString(),
    complete_by: new Date(respondAt + draft.completeByHours * 60 * 60 * 1000).toISOString(),
    // The server needs one, but nobody picks it any more: 'photo' means a photo or a video (proofAsk in dareView).
    verification_method: 'photo',
    audience: 'individual',
    recipient_user_ids: [recipientId],
  };
  if (draft.rewardAmount && draft.rewardAmount > 0) payload.reward_amount = Math.min(REWARD_MAX, Math.round(draft.rewardAmount));
  return payload;
}
