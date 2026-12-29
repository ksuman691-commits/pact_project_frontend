import type { Dare } from '@/types'
import { activeDeadline, creatorFace, dareState, firstName, paidUnconfirmed, payBy, proofWords, recipientFace, timeLeft, waitingForUpi, type DareRole } from '@/lib/dareView'
import { daredCircle } from '@/lib/circleDares'
import { parseApiDate } from '@/lib/dareCountdown'

/** done: it happened. now: the one thing everyone is waiting for. next: still to come. stopped: it ended here. */
export type StepStatus = 'done' | 'now' | 'next' | 'stopped'
export type StepIcon = 'send' | 'yes' | 'proof' | 'review' | 'pay' | 'open' | 'again'

export interface DareStep {
  key: StepIcon
  status: StepStatus
  title: string
  detail?: string | null
  /** Time left on the step that's running. */
  left?: string | null
}

/** "Today, 19:44", "Tomorrow, 09:00", "Sat 26 Dec, 19:46". */
export function stepTime(raw?: string | null, now = new Date()): string | null {
  const at = parseApiDate(raw)
  if (!at) return null
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((midnight(at) - midnight(now)) / 86_400_000)
  const time = at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const day =
    days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : at.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  return `${day}, ${time}`
}

const by = (raw?: string | null) => {
  const at = stepTime(raw)
  return at ? `By ${at.replace(/^(Today|Tomorrow|Yesterday)/, (word) => word.toLowerCase())}` : null
}

/** "24 hours", "2 days": how long they get once they say yes. */
function windowLength(dare: Dare): string | null {
  const from = parseApiDate(dare.respond_by)
  const to = parseApiDate(dare.complete_by)
  if (!from || !to) return null
  const hours = Math.round((to.getTime() - from.getTime()) / 3_600_000)
  if (hours <= 0) return null
  return hours > 24 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} ${hours === 1 ? 'hour' : 'hours'}`
}

/** A week after "I've paid", with no answer. */
const unanswered = (doer: string, amount: number): DareStep => ({
  key: 'pay',
  status: 'stopped',
  title: `₹${amount} paid, not confirmed`,
  detail: doer === 'You' ? "You haven't said if it arrived" : `${doer} hasn't said if it arrived`,
})

/** A dare from start to finish, in the viewer's own words, so what happens next is never a guess. */
export function dareSteps(dare: Dare, role: DareRole): DareStep[] {
  const state = dareState(dare)
  const sender = role === 'creator' ? 'You' : firstName(creatorFace(dare).name)
  const doerFace = recipientFace(dare)
  // The dare of the day has no one person on it until you join: then it's your own run.
  const doer = role === 'doer' || dare.is_official ? 'You' : firstName(doerFace?.name ?? 'They')
  const them = doer === 'You' ? 'you' : doer
  const say = (who: string, you: string, they: string) => `${who} ${who === 'You' ? you : they}`
  const proof = proofWords(dare)
  // Once it's in, what they actually sent.
  const sent = dare.proof_type === 'video' ? 'a video' : dare.proof_type === 'photo' ? 'a photo' : 'proof'
  const deadline = activeDeadline(dare)
  const left = deadline ? timeLeft(deadline.target) : null
  const steps: DareStep[] = []

  if (dare.is_open) {
    const took = dare.recipient_count ?? 0
    const done = dare.completed_count ?? 0
    const count = took > 0 ? `${took} took it${done > 0 ? `, ${done} done` : ''}` : null
    steps.push({ key: 'send', status: 'done', title: `${sender} dared everyone`, detail: stepTime(dare.created_at) })
    if (state === 'open') {
      steps.push({ key: 'open', status: 'now', title: 'Anyone can take it', detail: [by(dare.respond_by), count].filter(Boolean).join(' · '), left })
    } else {
      // Closed early: the time it would have run to means nothing any more.
      steps.push({ key: 'open', status: took > 0 ? 'done' : 'stopped', title: took > 0 ? 'Closed to new people' : 'Closed, nobody took it', detail: [state === 'cancelled' ? null : stepTime(dare.respond_by), count].filter(Boolean).join(' · ') || null })
    }
    const each = windowLength(dare)
    if (state === 'open') steps.push({ key: 'proof', status: 'next', title: `Each person posts ${proof}`, detail: each ? `Within ${each} of taking it` : null })
    return steps
  }

  const circle = role === 'viewer' ? null : daredCircle(dare)
  steps.push({ key: 'send', status: 'done', title: dare.is_official ? 'CirclePact set the dare' : circle ? `${sender} dared ${circle}` : `${sender} sent the dare`, detail: stepTime(dare.starts_at ?? dare.created_at) })

  // 2. The yes
  if (state === 'declined') {
    steps.push({ key: 'yes', status: 'stopped', title: say(doer, 'passed on this one', 'passed on this one') })
    return steps
  }
  if (state === 'expired') {
    steps.push({ key: 'yes', status: 'stopped', title: 'No answer in time', detail: stepTime(dare.respond_by) })
    return steps
  }
  if (dare.accepted_at) {
    steps.push({ key: 'yes', status: 'done', title: `${doer} said yes`, detail: stepTime(dare.accepted_at) })
  } else if (state === 'awaiting_response' || state === 'open') {
    const asked = dare.ask?.status === 'pending' ? `${doer} asked for ₹${dare.ask.amount}` : null
    steps.push({ key: 'yes', status: 'now', title: dare.is_official ? 'You join in' : say(doer, 'answer', 'answers'), detail: [by(dare.respond_by), asked].filter(Boolean).join(' · '), left })
  }
  // "I did do it": they were marked not done once and asked for a second look.
  const again: DareStep | null =
    dare.second_look_at && dare.proof_submitted_at && role !== 'viewer'
      ? { key: 'again', status: 'done', title: `${doer} asked for a second look`, detail: stepTime(dare.second_look_at) }
      : null
  if (state === 'cancelled') {
    if (dare.proof_submitted_at) steps.push({ key: 'proof', status: 'done', title: `${doer} posted ${sent}`, detail: stepTime(dare.proof_submitted_at) })
    if (again) steps.push(again)
    steps.push({ key: 'review', status: 'stopped', title: `${sender} ${dare.opted_out ? 'opted out' : 'called it off'}`, detail: `Never counts against ${them}` })
    const promised = Number(dare.reward_amount ?? 0)
    if (dare.opted_out && promised && role !== 'viewer') {
      const paid = dare.reward?.status
      if (paid === 'received') steps.push({ key: 'pay', status: 'done', title: `${sender} paid ${them} ₹${promised} after all`, detail: stepTime(dare.reward?.resolved_at) })
      else if (paidUnconfirmed(dare)) steps.push(unanswered(doer, promised))
      else if (paid === 'sent') steps.push({ key: 'pay', status: 'now', title: say(doer, `check ₹${promised} arrived`, `checks ₹${promised} arrived`), detail: 'Marked as sent' })
      else steps.push({ key: 'pay', status: 'stopped', title: `₹${promised} wasn't paid` })
    }
    return steps
  }

  // 3. The proof
  if (dare.proof_submitted_at) {
    steps.push({ key: 'proof', status: 'done', title: `${doer} posted ${sent}`, detail: stepTime(dare.proof_submitted_at) })
  } else if (state === 'in_progress') {
    steps.push({ key: 'proof', status: 'now', title: say(doer, `post ${proof}`, `posts ${proof}`), detail: by(dare.complete_by), left })
  } else if (state === 'not_completed') {
    steps.push({ key: 'proof', status: 'stopped', title: 'Time ran out before the proof', detail: stepTime(dare.complete_by) })
    return steps
  } else if (state !== 'completed') {
    const each = windowLength(dare)
    steps.push({ key: 'proof', status: 'next', title: say(doer, `post ${proof}`, `posts ${proof}`), detail: each ? `Within ${each} of saying yes` : null })
  }
  // Posting the proof finishes a CirclePact dare: nobody has to check it.
  if (dare.is_official) return steps

  const amount = Number(dare.reward_amount ?? 0)
  // 4. The check
  if (again) steps.push(again)
  if (state === 'not_completed') {
    steps.push({ key: 'review', status: 'stopped', title: `${sender} ${again ? 'kept it as not done' : 'marked it not done'}`, detail: stepTime(dare.not_done_at) })
    return steps
  }
  if (state === 'completed') {
    steps.push({ key: 'review', status: 'done', title: `${sender} marked it done`, detail: stepTime(dare.completed_at) })
  } else {
    steps.push({ key: 'review', status: state === 'awaiting_review' ? 'now' : 'next', title: amount && role !== 'viewer' ? say(sender, 'mark it done and pay', 'marks it done and pays') : say(sender, 'mark it done', 'marks it done') })
  }

  // 5. The reward: only the two people in it ever have the amount.
  if (amount && role !== 'viewer') {
    const money = `₹${amount}`
    const status = dare.reward?.status
    if (state !== 'completed') steps.push({ key: 'pay', status: 'next', title: `${say(sender, 'pay', 'pays')} ${them} ${money}`, detail: `Over UPI, straight to ${them}` })
    else if (status === 'received') steps.push({ key: 'pay', status: 'done', title: `${sender} paid ${them} ${money}`, detail: stepTime(dare.reward?.resolved_at ?? dare.reward?.sent_at) })
    else if (paidUnconfirmed(dare)) steps.push(unanswered(doer, amount))
    else if (status === 'sent') steps.push({ key: 'pay', status: 'now', title: say(doer, `check ${money} arrived`, `checks ${money} arrived`), detail: 'Marked as sent' })
    else steps.push({ key: 'pay', status: 'now', title: `${say(sender, 'pay', 'pays')} ${them} ${money}`, detail: status === 'not_received' ? `${doer === 'You' ? "You haven't" : `${doer} hasn't`} received it yet` : waitingForUpi(dare, role) ? `${doer} hasn't added a UPI ID yet` : role === 'creator' && payBy(dare) ? `By ${payBy(dare)}, to keep your Circle Score` : `Over UPI, straight to ${them}` })
  }
  return steps
}
