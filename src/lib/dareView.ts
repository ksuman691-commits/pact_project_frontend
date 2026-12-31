import type { Dare, DarePerson, DareState } from '@/types'
import { isDareExpired, parseApiDate } from '@/lib/dareCountdown'

/**
 * One place that turns a dare + who's looking into what the screens show:
 * the status words, the deadline that matters, and the single next step.
 * The server sends `state`; the fallback below only covers older responses.
 */

export type DareRole = 'creator' | 'doer' | 'viewer'

export function dareRole(dare: Dare, viewerId?: number | null): DareRole {
  if (viewerId == null) return 'viewer'
  if (dare.creator_id === viewerId) return 'creator'
  if (dare.recipient?.user_id === viewerId || dare.my_recipient_status) return 'doer'
  return 'viewer'
}

export function dareState(dare: Dare): DareState {
  if (dare.state) return dare.state
  const mine = dare.my_recipient_status || dare.status
  if (dare.status === 'cancelled') return 'cancelled'
  if (mine === 'completed') return 'completed'
  if (mine === 'failed') return 'not_completed'
  if (mine === 'declined') return 'declined'
  if (isDareExpired(dare)) return 'expired'
  if (mine === 'accepted') return dare.proof_url ? 'awaiting_review' : 'in_progress'
  return 'awaiting_response'
}

export const STATE_LABEL: Record<DareState, string> = {
  awaiting_response: 'Awaiting response',
  in_progress: 'In progress',
  awaiting_review: 'Proof submitted',
  completed: 'Completed',
  not_completed: 'Not completed',
  declined: 'Declined',
  expired: 'Expired',
  cancelled: 'Cancelled',
  open: 'Open to everyone',
}

/** What breaking a promise on a dare takes off the Circle Score. Same numbers as backend services/dare_promises.py. */
export const UNPAID_POINTS = 5
export const OPT_OUT_POINTS = 2

/** The creator opted out of a dare with a reward, and it still hasn't been paid. They can pay it any time. */
export function optedOutUnpaid(dare: Dare): boolean {
  return Boolean(dare.opted_out && dare.reward_amount) && dare.reward?.status !== 'received'
}

/** "Wed 30 Dec": the last day to pay without it touching the Circle Score. Null when there's no such day, or it has passed. */
export function payBy(dare: Dare, now = Date.now()): string | null {
  const at = parseApiDate(dare.reward_due_at)
  return at && at.getTime() > now ? at.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : null
}

/** A reward was promised for a finished dare and hasn't been confirmed as received. */
export function rewardOwed(dare: Dare): boolean {
  return dareState(dare) === 'completed' && Boolean(dare.reward_amount) && dare.reward?.status !== 'received'
}

/** The sender said they paid a week ago and nobody has said whether it arrived. Nobody is asked any more, but it can still be answered. */
export function paidUnconfirmed(dare: Dare): boolean {
  return dare.reward?.status === 'sent' && Boolean(dare.reward.unconfirmed)
}

/** You owe a reward and they have no UPI ID yet: you can remind them, or say you paid another way. */
export function waitingForUpi(dare: Dare, role: DareRole): boolean {
  return role === 'creator' && rewardOwed(dare) && !dare.payee_upi_ready && dare.reward?.status !== 'sent'
}

/**
 * What the proof has to be: a video, a photo, or either (null). The sender stopped choosing on
 * 27 Dec 2026, so a person's dare takes either, unless it was sent earlier asking for a video.
 * Staff still choose for the dare of the day.
 */
export function proofAsk(dare: Dare): 'photo' | 'video' | null {
  if (dare.verification_method === 'video') return 'video'
  return dare.is_official && dare.verification_method === 'photo' ? 'photo' : null
}

/** "a photo", "a video", "a photo or video", for the middle of a sentence. */
export function proofWords(dare: Dare): string {
  const ask = proofAsk(dare)
  return ask ? `a ${ask}` : 'a photo or video'
}

export type DareNext =
  | 'respond' // person dared: accept or decline (or ask for more)
  | 'answer_ask' // creator: they asked for more
  | 'post_proof' // person dared: on the clock
  | 'review' // creator: proof is in
  | 'pay' // creator: done, reward to send
  | 'add_upi' // person dared: proof is in, needs a UPI ID to be paid
  | 'confirm_reward' // person dared: creator says they paid
  | 'second_look' // person dared: marked not done, can say "I did do it" once
  | 'claim' // an open dare, or the dare of the day
  | 'see_mine' // an open dare you already took: your own dare has the clock
  | null

export function nextStep(dare: Dare, role: DareRole): DareNext {
  const state = dareState(dare)
  // Open to join: anyone looking, and someone who left a CirclePact dare and may come back.
  if (dare.is_open && dare.my_dare_id) return 'see_mine'
  if (state === 'open') return role === 'viewer' || (dare.is_official && role === 'doer') ? 'claim' : null
  if (role === 'doer') {
    if (state === 'awaiting_response') return 'respond'
    if (state === 'in_progress') return 'post_proof'
    // Before it's marked done, so the sender can pay in the same tap.
    if (state === 'awaiting_review' && dare.reward_amount && dare.payee_upi_ready === false) return 'add_upi'
    if (state === 'not_completed' && dare.can_ask_second_look) return 'second_look'
    // They opted out and then paid after all.
    if (dare.opted_out && dare.reward?.status === 'sent') return paidUnconfirmed(dare) ? null : 'confirm_reward'
    if (rewardOwed(dare)) {
      if (dare.reward?.status === 'sent') return paidUnconfirmed(dare) ? null : 'confirm_reward'
      if (dare.payee_upi_ready === false) return 'add_upi'
    }
    return null
  }
  if (role === 'creator') {
    if (state === 'awaiting_response' && dare.ask?.status === 'pending') return 'answer_ask'
    if (state === 'awaiting_review') return 'review'
    if (rewardOwed(dare) && dare.payee_upi_ready && dare.reward?.status !== 'sent') return 'pay'
  }
  return null
}

/**
 * Which way the money went on a finished dare, from where the viewer sits:
 * "You earned ₹101", "₹101 on its way", "You paid ₹21", "₹21 to pay". Null without a reward.
 */
export function rewardLine(dare: Dare, role: DareRole): string | null {
  const amount = Number(dare.reward_amount ?? 0)
  if (!amount || role === 'viewer') return null
  const status = dare.reward?.status
  if (paidUnconfirmed(dare)) return 'Paid, not confirmed'
  if (dare.opted_out && status !== 'received' && status !== 'sent') return `₹${amount} not paid`
  if (role === 'doer') return status === 'received' ? `You earned ₹${amount}` : status === 'sent' ? `₹${amount} sent to you` : `₹${amount} on its way`
  return status === 'received' || status === 'sent' ? `You paid ₹${amount}` : `₹${amount} to pay`
}

/** "4 took it", "Nobody has taken it yet": how an open dare is doing. */
export function takenLine(dare: Dare): string {
  const took = dare.recipient_count ?? 0
  return took > 0 ? `${took} took it` : isActive(dare) ? 'Be the first to take it' : 'Nobody took it'
}

/** Still going: on a clock, waiting on someone, or money still to settle. */
export function isActive(dare: Dare): boolean {
  const state = dareState(dare)
  return state === 'awaiting_response' || state === 'in_progress' || state === 'awaiting_review' || state === 'open' || rewardOwed(dare) || (optedOutUnpaid(dare) && dare.reward?.status === 'sent' && !paidUnconfirmed(dare))
}

/** The deadline that matters right now, if any. */
export function activeDeadline(dare: Dare): { target: string; verb: 'respond' | 'complete' } | null {
  const state = dareState(dare)
  if (state === 'awaiting_response' || state === 'open') return { target: dare.respond_by, verb: 'respond' }
  if (state === 'in_progress') return { target: dare.complete_by, verb: 'complete' }
  return null
}

/** Waiting on this person: to answer, post proof, mark it or pay. The Dares list and the number on its tab both use it. */
export function needsYou(dare: Dare, viewerId?: number | null): boolean {
  // An open dare that's over and that people took lives on as each of their dares.
  if (dare.is_open && !isActive(dare) && (dare.recipient_count ?? 0) > 0) return false
  return isActive(dare) && nextStep(dare, dareRole(dare, viewerId)) !== null
}

export interface DareFace {
  name: string
  username?: string | null
  avatarUrl?: string | null
  onFire?: boolean | null
}

const display = (person: { full_name?: string | null; username?: string | null } | null | undefined, fallback: string) =>
  person?.full_name || (person?.username ? `@${person.username}` : '') || fallback

export function creatorFace(dare: Dare): DareFace {
  return {
    name: display({ full_name: dare.creator_full_name, username: dare.creator_username }, 'Someone'),
    username: dare.creator_username,
    avatarUrl: dare.creator_avatar_url,
    onFire: dare.creator_on_fire,
  }
}

export function recipientFace(dare: Dare): DareFace | null {
  const person: DarePerson | null | undefined = dare.recipient
  if (!person) return null
  return { name: display(person, 'Someone'), username: person.username, avatarUrl: person.avatar_url, onFire: person.on_fire }
}

export const firstName = (name: string) => name.replace(/^@/, '').trim().split(/\s+/)[0] || name

/** "2h 14m", "45m", "1d 3h": precise enough to act on, short enough for a pill. */
export function timeLeft(target: string | null | undefined, now = Date.now()): string | null {
  if (!target) return null
  const hasZone = /[Zz]|[+-]\d{2}:?\d{2}$/.test(target)
  const at = new Date(hasZone ? target : `${target}Z`).getTime()
  if (Number.isNaN(at)) return null
  const ms = at - now
  if (ms <= 0) return null
  const minutes = Math.floor(ms / 60000)
  if (minutes < 60) return `${Math.max(1, minutes)}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ${minutes % 60}m`
  return `${Math.floor(hours / 24)}d ${hours % 24}h`
}

const HOUR = 3_600_000

/**
 * How much of the running clock is left, 0 to 1, for the ring on a dare card.
 * Waiting to be answered: from sent to the answer-by time. On the clock: from
 * the moment it was accepted to the finish-by time. Null when no clock runs.
 */
export function clockLeft(dare: Dare, now = Date.now()): number | null {
  const deadline = activeDeadline(dare)
  if (!deadline) return null
  const end = parseDate(deadline.target)
  if (end == null) return null
  const startRaw = deadline.verb === 'respond' ? dare.created_at : dare.accepted_at
  let start = parseDate(startRaw)
  if (start == null) {
    // Older response without accepted_at: the finish window is 24h or 48h.
    if (deadline.verb === 'complete') start = end - (end - now > 24 * HOUR ? 48 : 24) * HOUR
    else return null
  }
  const total = end - start
  if (total <= 0) return 0
  return Math.min(1, Math.max(0, (end - now) / total))
}

function parseDate(raw?: string | null): number | null {
  const at = parseApiDate(raw)
  return at ? at.getTime() : null
}

/** "11h", "42m", "<1m": the short form that fits in the middle of the ring. */
export function compactLeft(target: string | null | undefined, now = Date.now()): string | null {
  const end = parseDate(target)
  if (end == null) return null
  const ms = end - now
  if (ms <= 0) return '0m'
  const hours = Math.floor(ms / HOUR)
  if (hours >= 48) return `${Math.floor(hours / 24)}d`
  if (hours >= 1) return `${hours}h`
  const minutes = Math.floor(ms / 60_000)
  return minutes < 1 ? '<1m' : `${minutes}m`
}

/** An open dare stops taking people here (OPEN_DARE_MAX on the server). */
export const OPEN_DARE_MAX = 50

/** How many times you can cheer someone on while they do your dare (CHEERS_PER_DARE on the server). */
export const CHEERS_PER_DARE = 2

/** The viewer sent this dare, someone is doing it, and there's a cheer left. */
export function canCheer(dare: Dare, role: DareRole): boolean {
  return role === 'creator' && !dare.is_open && !dare.is_official && dareState(dare) === 'in_progress' && (dare.cheer?.count ?? 0) < CHEERS_PER_DARE
}
