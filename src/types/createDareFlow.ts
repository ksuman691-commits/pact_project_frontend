export interface DareRecipientPick {
  id: number;
  username: string;
  full_name?: string;
  avatar_url?: string | null;
}

export interface DareDraft {
  title: string;
  description: string;
  respondByHours: number;
  completeByHours: number;
  /** Each person picked gets their own one-to-one dare (up to MAX_DARE_RECIPIENTS). */
  recipients: DareRecipientPick[];
  /** Or dare a whole circle instead: every other member gets their own dare. */
  circle?: { id: number; name: string; others: number } | null;
  /** Or dare everyone on CirclePact: one open dare anyone can take. No reward on these. */
  open?: boolean;
  verificationMethod: 'photo' | 'video';
  /** Optional reward in rupees (1 to 500), paid by you over UPI after you mark it done. */
  rewardAmount: number | null;
  /**
   * Set when the flow was launched from a specific user's "Dare [Name]"
   * CTA (e.g. a shared-circle profile) — the recipient is already known,
   * so the visibility and recipient-picker questions must be skipped
   * entirely and that person shown as an already-attached recipient
   * instead of asking again. Mirrors PactDraft.audiencePreset.
   */
  recipientPreset?: boolean;
}

export function createEmptyDareDraft(): DareDraft {
  return {
    title: '',
    description: '',
    respondByHours: 12,
    completeByHours: 24,
    recipients: [],
    verificationMethod: 'photo',
    rewardAmount: null,
  };
}

/** Who → What → Send (the terms and the slide), then the "Dare sent." screen. */
export type DareFlowStep = 'title' | 'recipients' | 'terms' | 'success';

export const MAX_DARE_RECIPIENTS = 5;

/** The server's own limits: a whole circle at once, and how many people can take one open dare. */
export const MAX_CIRCLE_DARE = 50;
export const MAX_OPEN_TAKERS = 50;

export interface CreatedDare {
  id: number;
  title: string;
  /** Everyone a dare reached, and anyone it could not be sent to. */
  sentTo?: string[];
  /** Set when the dare went to a whole circle. */
  circle?: { name: string; sent: number };
  /** Set when it's open to everyone. */
  open?: boolean;
  failedFor?: string[];
}
