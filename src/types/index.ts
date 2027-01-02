export interface User {
  id?: number;
  user_uuid: string; // UUID for public API
  username: string;
  email: string;
  full_name: string;
  reputation_score: number;
  is_active?: boolean;
  created_at?: string;
  avatar_url?: string;
  on_fire?: boolean | null;
  bio?: string;
  is_staff?: boolean;
  // Self-declared, provider-agnostic age verification (see /verify-age and
  // BACKEND_SPEC_CONTENT_MODERATION.md). Set via PATCH /api/users/me
  // (live). `useAuthStore`'s completeAgeVerification also has a
  // localStorage-only fallback (see lib/ageVerification.ts) for transient
  // failures so the gate isn't unpassable if that call hiccups.
  date_of_birth?: string | null;
  // True until the person accepts the current Terms and Privacy Policy (see /consent).
  needs_consent?: boolean;
}

export type CuratedContentType = 'pact' | 'dare';
export type CuratedContentStatus = 'draft' | 'approved' | 'rejected';

export interface CuratedContent {
  id: number;
  title: string;
  description: string;
  category: string;
  type: CuratedContentType;
  status?: CuratedContentStatus;
  trending_until?: string | null;
  duration_days?: number | null;
  target?: string | number | null;
  defaults?: Record<string, unknown> | null;
  source?: 'ai_generated' | 'manual';
  rejection_reason?: string | null;
  reviewed_at?: string | null;
}

export interface CuratedContentListResponse {
  items: CuratedContent[];
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
}

export interface CircleMemberPreview {
  user_id: number;
  name: string;
  avatar_url?: string | null;
  on_fire?: boolean | null;
  /** true = sent proof this week, false = didn't, null = unknown (never treat as missed). */
  sent_proof_this_week: boolean | null;
  reason?: 'connected' | 'active' | 'new' | 'member';
}

export interface Circle {
  id: number;
  circle_uuid?: string; // UUID for public API
  name: string;
  description?: string;
  owner_id: number;
  owner_username?: string;
  owner_avatar_url?: string;
  owner_on_fire?: boolean | null;
  is_public?: boolean;
  visibility?: 'public' | 'private';
  member_count?: number;
  photo_url?: string | null;
  /** The wide picture across the top of the circle's page. */
  cover_url?: string | null;
  /** Up to 5 members, already ranked by the backend. Absent until it ships. */
  members_preview?: CircleMemberPreview[];
  created_at: string;
  updated_at?: string;
  members?: User[];
}

export interface Pact {
  id: number;
  pact_uuid?: string; // UUID for public API
  creator_id: number;
  circle_id?: number;
  title: string;
  /** Set only for the creator, when the team took the pact down. */
  taken_down?: { at: string; reason: string | null; reason_label: string; note: string | null } | null;
  description: string;
  deadline?: string;
  end_date?: string;
  start_date?: string;
  duration_days?: number;
  days_required?: number | null;
  days_completed?: number;
  /** The creator's rest days so far, as day numbers (one a pact week); they count toward finishing. */
  rest_days?: number[];
  /** Every day the creator posted (day numbers). */
  moment_days?: number[];
  outcome?: 'completed' | 'not_completed' | null;
  completion_rule?: 'manual' | 'moments_75';
  timezone?: string;
  is_milestone?: boolean;
  day_strip?: PactDayStripEntry[];
  status: 'pending' | 'active' | 'completed' | 'failed' | 'cancelled';
  verification_type?: string;
  verification_method?: string;
  proof_url?: string;
  required_approvers?: number;
  is_public?: boolean; // NEW: Public or Private pact
  visibility?: 'public' | 'private' | 'circle_only';
  // Closed enum on the backend (pactcategory): fitness | startup | coding |
  // creator | study | habits | social. Sent on create via the VIBE_TO_CATEGORY
  // map (VIBE_TO_CATEGORY in src/lib/createPactFlow/content.ts) and already used to filter
  // the personalized feed (usePersonalizedFeed(category)).
  category?: string;
  created_at: string;
  updated_at?: string;
  creator?: User | any;
  creator_username?: string;
  creator_full_name?: string;
  creator_avatar_url?: string;
  creator_on_fire?: boolean | null;
  circle_name?: string;
  circle_icon_emoji?: string;
}

export interface PactDayStripEntry {
  day: number;
  date: string;
  has_moment: boolean;
  /** A missed day that's this week's rest day: not counted as missed. */
  is_rest?: boolean;
  type: 'photo' | 'video' | null;
  thumbnail_url: string | null;
}

// Mutual-goal matching — GET /api/pacts/{pact_id}/matches (see
// BACKEND_SPEC_MUTUAL_GOAL_MATCHING.md). NOT YET LIVE on the backend;
// consumed via useGoalMatches (src/hooks/usePactMatches.ts), which treats a
// 404/network error as "no matches" rather than surfacing an error state.
export interface PactMatch {
  user_id: number;
  username: string;
  full_name: string;
  avatar_url: string | null;
  on_fire?: boolean | null;
  pact_id: number;
  pact_title: string;
}

export interface PactMatchesResponse {
  category: string;
  total_count: number;
  matches: PactMatch[];
}

export interface PactParticipant {
  id: number;
  user_id: number;
  pact_id: number;
  circle_id: number;
  role: 'creator' | 'participant' | 'verifier';
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  joined_at: string;
  user?: User;
}

export interface PactJoinRequest {
  id: number;
  request_uuid: string;
  pact_id: number;
  user_id: number;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  request_message?: string;
  requested_at: string;
  responded_at?: string;
  response_message?: string;
  user?: User;
  pact?: Pact;
}

export interface Verification {
  id: number;
  pact_id: number;
  verifier_id: number;
  q1_answer: string;
  q2_answer: string;
  q3_answer: string;
  q4_answer: string;
  confidence_score: number;
  created_at: string;
}

export interface Short {
  id: number;
  pact_id: number;
  video_url: string;
  view_count: number;
  support_count: number;
  challenge_count: number;
  confidence_score: number;
  created_at: string;
  pact?: Pact;
}

// The live API (GET /api/dares/{id}/recipients) returns username/avatar_url
// as flat fields on the recipient record, not a nested `user` object — this
// mirrors that actual response shape instead of a guessed/nested one.
export interface DareRecipient {
  id: number;
  user_id: number;
  username: string;
  avatar_url?: string | null;
  on_fire?: boolean | null;
  full_name?: string | null;
  status: 'pending' | 'accepted' | 'declined' | 'completed' | 'failed';
  responded_at?: string;
  completed_at?: string;
}

export interface DareProof {
  id: number;
  dare_id: number;
  user_id: number;
  proof_type: 'photo' | 'video' | 'checklist';
  proof_url?: string;
  caption?: string;
  uploaded_at: string;
  user?: User;
}

export interface DareVerification {
  id: number;
  dare_id: number;
  verifier_id: number;
  q1_answer: 'yes' | 'no';
  q2_answer: 'yes' | 'no';
  q3_answer: 'yes' | 'no';
  q4_answer: 'yes' | 'no';
  q1_reason?: string;
  q2_reason?: string;
  q3_reason?: string;
  q4_reason?: string;
  confidence_score: number;
  created_at: string;
  verifier?: User;
}

/** Where a dare is in its life, worked out by the server (see the backend's dares.py). */
export type DareState =
  | 'awaiting_response'
  | 'in_progress'
  | 'awaiting_review'
  | 'completed'
  | 'not_completed'
  | 'declined'
  | 'expired'
  | 'cancelled'
  | 'open';

export interface DarePerson {
  user_id: number;
  username?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  on_fire?: boolean | null;
}

/** started -> sent (creator says they paid) -> received | not_received (doer's answer). */
export interface DareRewardState {
  status: 'started' | 'sent' | 'received' | 'not_received';
  amount: number;
  sent_at?: string | null;
  resolved_at?: string | null;
  /** The UPI reference number the sender added, if they did. */
  upi_ref?: string | null;
  /** They said they paid a week ago and there's been no answer. */
  unconfirmed?: boolean;
}

/** One message between the two people in a dare. */
export interface DareTalkMessage {
  id: number;
  user_id: number;
  is_mine: boolean;
  body: string;
  /** Taken down by staff; the body is empty. */
  removed: boolean;
  created_at: string;
}

export interface DareTalkPage {
  /** False when the other person closed their account. */
  can_post: boolean;
  has_more: boolean;
  messages: DareTalkMessage[];
}

export interface DareAsk {
  amount: number;
  note?: string | null;
  /** pending: waiting on the creator · agreed · kept · withdrawn (they accepted anyway) */
  status: 'pending' | 'agreed' | 'kept' | 'withdrawn';
  asked_at?: string | null;
  answered_at?: string | null;
}

export interface Dare {
  id: number;
  dare_uuid?: string;
  creator_id: number;
  title: string;
  description: string;
  deadline?: string;
  // Real backend field names (confirmed against the live API — the
  // earlier `respond_by_date`/`complete_by_date` names never existed on
  // any dare response and were the root cause of the "Invalid Date" bug).
  respond_by: string;
  complete_by: string;
  // Server-provided absolute expiry used by the card countdown when present.
  expires_at?: string;
  recipients?: DareRecipient[];
  // Only 'pending' has been observed live; kept loose since the backend
  // doesn't document a closed enum here.
  status: string;
  // Real backend field is "audience", not "visibility" — the old
  // `dare.visibility === 'public'` check on the detail page never matched
  // anything, so the Claim flow was unreachable for public dares.
  audience: 'public' | 'individual' | string;
  circle_id?: number;
  verification_method?: string;
  verification_questions?: string[];
  proof_url?: string;
  /** Every photo sent together as the proof (up to 4), or the one video. */
  proof_media?: { url: string | null; type: 'photo' | 'video' | 'checklist' }[];
  proof_type?: string;
  created_at: string;
  updated_at?: string;
  creator?: User;
  creator_username?: string;
  creator_full_name?: string;
  creator_avatar_url?: string;
  creator_on_fire?: boolean | null;
  circle_name?: string;
  // Real field from the backend — total recipients on the dare.
  recipient_count?: number;
  // Optional, sent only by newer backends: how many finished it, and whether
  // CirclePact itself posted it (the dare of the day).
  completed_count?: number;
  is_official?: boolean;
  reported_by_me?: boolean;
  /** A CirclePact dare: when it opened. */
  starts_at?: string | null;
  /** Someone's dare to everyone on CirclePact. recipient_count is how many people took it. */
  is_open?: boolean;
  /** On an open dare: the viewer's own dare, once they've taken it. */
  my_dare_id?: number | null;
  /** On a taker's own dare: the open dare it came from. */
  open_dare_id?: number | null;
  /** An open dare, or a taker's own: the people in it see who's in, and each other's proof. */
  proofs_shared?: boolean;
  // Real field: the viewer's own recipient status on this dare, or null if
  // the viewer isn't a recipient (e.g. they're the creator, or it's a
  // public dare they haven't claimed). Drives Accept/Decline/Upload Proof
  // affordances — see mapDare's derived isPendingForMe/isAcceptedByMe/etc.
  my_recipient_status?: 'pending' | 'accepted' | 'declined' | 'completed' | 'failed' | null;
  /** Server-computed lifecycle state; every screen reads this. */
  state?: DareState;
  /** The one person who was dared. */
  recipient?: DarePerson | null;
  /** Only sent to the creator and the person dared. */
  reward_amount?: number | null;
  reward?: DareRewardState | null;
  /** The person dared has a UPI ID, so the creator can pay. */
  payee_upi_ready?: boolean | null;
  /** Pay by then to keep your Circle Score. */
  reward_due_at?: string | null;
  /** The creator backed out after the proof was in; state is 'cancelled'. */
  opted_out?: boolean;
  /** The creator already asked for new proof (once per dare). */
  asked_again?: boolean;
  /** Marked not done, and you (who did it) can still say "I did do it". */
  can_ask_second_look?: boolean;
  /** The doer asked the creator to look again (once per dare); the next answer stands. */
  second_look_at?: string | null;
  second_look_note?: string | null;
  not_done_at?: string | null;
  /** "Ask for more": the person dared asked once for a bigger reward. Only the two of them see it. */
  ask?: DareAsk | null;
  /** The sender's cheers while they do it, once there is one. Only the two of them see it. */
  cheer?: { count: number; left: number; sent_at?: string | null } | null;
  /** What the two of them said, once proof was posted. Null for anyone else, and across a block. */
  talk?: { count: number; unread: number; last?: { mine: boolean; body: string; at: string } | null } | null;
  shared_publicly?: boolean;
  completed_at?: string | null;
  proof_caption?: string | null;
  proof_submitted_at?: string | null;
  /** When the person dared said yes; their clock to finish runs from here. */
  accepted_at?: string | null;
  // Derived client-side in mapDare from my_recipient_status, since the
  // backend has no is_accepted_by_me/is_completed_by_me fields.
  recipientCount?: number;
  isAcceptedByMe?: boolean;
  isCompletedByMe?: boolean;
  isPendingForMe?: boolean;
  isDeclinedByMe?: boolean;
}

/** Someone in a dare sent to everyone, as the others in it see them. */
export interface OpenDarePerson {
  person: DarePerson;
  is_me: boolean;
  /** Their own dare. Only the sender can open it; for the others it's what a report is about. */
  dare_id: number;
  state: 'posted' | 'doing';
  posted_at?: string | null;
  /** Empty until the viewer has posted their own proof. */
  proof_type?: string | null;
  proof_media: { url: string | null; type: 'photo' | 'video' | 'checklist' }[];
  proof_caption?: string | null;
}

export interface OpenDareWall {
  open_dare_id: number;
  shared: boolean;
  role: 'sender' | 'taker' | 'viewer';
  can_see_proofs: boolean;
  in_count: number;
  posted_count: number;
  people: OpenDarePerson[];
}

export interface AuthToken {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  user?: User;
}
