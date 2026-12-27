'use client'

import ProfileLink from '@/components/ProfileLink'
import { useEffect, useState } from 'react'
import { Camera, Check, Eye, Globe, IndianRupee, Send, ThumbsUp, Video, X, Zap } from 'lucide-react'
import Avatar from '@/components/Avatar'
import CircleMark from '@/components/brand/CircleMark'
import { creatorFace, dareState, firstName, isActive, proofAsk, recipientFace, type DareFace, type DareRole } from '@/lib/dareView'
import { dareSteps, type DareStep } from '@/lib/dareSteps'
import Ticket from '@/components/ui/Ticket'
import type { Dare } from '@/types'

/**
 * The dare as a ticket: who dared whom with the reward between them, a torn edge, then every
 * step from sent to paid. Black is done, yellow is what everyone is waiting for, dashed is
 * still to come. A dare that ended without success is grey, like its card.
 */
export default function DareStoryCard({ dare, role }: { dare: Dare; role: DareRole }) {
  // The time left on the running step moves with the clock on the card above.
  const [, setTick] = useState(0)
  const running = isActive(dare)
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setTick((t) => t + 1), 30_000)
    return () => window.clearInterval(timer)
  }, [running])

  const steps = dareSteps(dare, role)
  const state = dareState(dare)
  const over = !running && state !== 'completed' && !(dare.is_open && (dare.recipient_count ?? 0) > 0)
  const doer = recipientFace(dare)
  const reward = role !== 'viewer' && dare.reward_amount ? dare.reward_amount : null

  return (
    <Ticket
      label="How this dare is going"
      tone={over ? 'over' : 'dare'}
      className="mx-1.5 sm:mx-0"
      top={
        <div className="px-4 pb-4 pt-5">
        <div className="flex items-start">
          <Side face={creatorFace(dare)} label={role === 'creator' ? 'You' : null} note="Dared" mark={dare.is_official} />
          <div className="relative flex h-[60px] min-w-0 flex-1 items-center justify-center" aria-hidden={reward ? undefined : true}>
            <span className="absolute inset-x-1 top-1/2 border-t-2 border-dashed border-[rgba(23,24,29,0.45)]" />
            <span className="relative flex h-9 items-center gap-1 rounded-full bg-[var(--navy)] px-3 text-[13.5px] font-extrabold tabular-nums text-[var(--dare)]">
              <Zap className="size-4" fill="currentColor" strokeWidth={0} aria-hidden="true" />
              {reward ? `₹${reward}` : null}
            </span>
          </div>
          {dare.is_open ? (
            <Side everyone note={dare.recipient_count ? `${dare.recipient_count} took it` : running ? 'Nobody yet' : 'No takers'} />
          ) : doer ? (
            <Side face={doer} label={role === 'doer' ? 'You' : null} note={yesNote(steps)} />
          ) : (
            <Side everyone note={dare.recipient_count ? `${dare.recipient_count} in` : 'Nobody yet'} />
          )}
        </div>
      </div>

        }
      >
      <ol className="px-4 pb-4 pt-5">
        {steps.map((step, i) => (
          <StepRow key={step.key} step={step} next={steps[i + 1]} video={(dare.proof_type ?? proofAsk(dare)) === 'video'} />
        ))}
      </ol>
    </Ticket>
  )
}

function yesNote(steps: DareStep[]): string {
  const yes = steps.find((s) => s.key === 'yes')
  if (yes?.status === 'done') return 'Said yes'
  if (yes?.status === 'now') return 'To answer'
  return !yes ? 'Called off' : yes.title.startsWith('No answer') ? 'No answer' : 'Passed'
}

function Side({ face, label, note, mark = false, everyone = false }: { face?: DareFace; label?: string | null; note: string; mark?: boolean; everyone?: boolean }) {
  const name = everyone ? 'Everyone' : label ?? (mark ? 'CirclePact' : firstName(face?.name ?? 'Someone'))
  return (
    <ProfileLink username={everyone || mark ? null : face?.username} className="flex w-[92px] shrink-0 flex-col items-center text-center text-[var(--ink)]">
      <span className="flex size-[60px] items-center justify-center rounded-full border border-[var(--edge-btn)] bg-[var(--card)]">
        {everyone ? <Globe className="size-7" strokeWidth={1.8} aria-hidden="true" /> : mark ? <CircleMark size={36} /> : <Avatar name={face?.name ?? 'Someone'} avatarUrl={face?.avatarUrl} onFire={face?.onFire} size={56} />}
      </span>
      <span className="mt-2 w-full truncate text-[14.5px] font-extrabold leading-tight tracking-[-0.01em]">{name}</span>
      <span className="mt-0.5 text-[12.5px] font-medium leading-tight">{note}</span>
    </ProfileLink>
  )
}

function StepRow({ step, next, video }: { step: DareStep; next?: DareStep; video: boolean }) {
  const { status } = step
  const icon =
    status === 'done' ? (
      <Check className="size-4" strokeWidth={3.2} />
    ) : status === 'stopped' ? (
      <X className="size-4" strokeWidth={3} />
    ) : step.key === 'again' ? (
      <Eye className="size-4" strokeWidth={2.3} />
    ) : step.key === 'yes' ? (
      <ThumbsUp className="size-4" strokeWidth={2.3} />
    ) : step.key === 'proof' ? (
      video ? <Video className="size-4" strokeWidth={2.3} /> : <Camera className="size-4" strokeWidth={2.3} />
    ) : step.key === 'pay' ? (
      <IndianRupee className="size-4" strokeWidth={2.5} />
    ) : step.key === 'open' ? (
      <Globe className="size-4" strokeWidth={2.2} />
    ) : step.key === 'review' ? (
      <Check className="size-4" strokeWidth={2.6} />
    ) : (
      <Send className="size-4" strokeWidth={2.3} />
    )
  const node =
    status === 'done'
      ? 'bg-[var(--navy)] text-[var(--dare)]'
      : status === 'now'
        ? 'bg-[var(--dare)] text-[var(--ink)] border border-[var(--edge)]'
        : status === 'stopped'
          ? 'bg-[var(--muted)] text-white'
          : 'border border-dashed border-[var(--muted)] text-[var(--muted)]'

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0" aria-current={status === 'now' ? 'step' : undefined}>
      {next && (
        <span
          className={`absolute bottom-0 left-[15px] top-8 border-l-2 ${status === 'done' && next.status !== 'next' ? 'border-[var(--edge)]' : 'border-dashed border-[var(--seat-border)]'}`}
          aria-hidden="true"
        />
      )}
      <span className={`relative flex size-8 shrink-0 items-center justify-center rounded-full ${node}`} aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1 pt-[5px]">
        <p className={`text-[14.5px] leading-[1.3] tracking-[-0.005em] ${status === 'now' ? 'font-extrabold' : status === 'next' ? 'font-semibold text-[var(--muted)]' : 'font-bold'}`}>{step.title}</p>
        {(step.detail || step.left) && (
          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[12.5px] leading-[1.35] text-[var(--muted)]">
            {step.detail && <p className="min-w-0">{step.detail}</p>}
            {status === 'now' && step.left && (
              <span className="shrink-0 rounded-full bg-[var(--navy)] px-2.5 py-[3px] text-[12.5px] font-extrabold tabular-nums text-[var(--dare)]">{step.left} left</span>
            )}
          </div>
        )}
      </div>
    </li>
  )
}
