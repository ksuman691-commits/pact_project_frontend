'use client'

import { useEffect, useState } from 'react'
import { Camera, Check, Globe, IndianRupee, Send, ThumbsUp, Video, X, Zap } from 'lucide-react'
import Avatar from '@/components/Avatar'
import CircleMark from '@/components/brand/CircleMark'
import { creatorFace, dareState, firstName, isActive, recipientFace, type DareFace, type DareRole } from '@/lib/dareView'
import { dareSteps, type DareStep } from '@/lib/dareSteps'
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
  const top = over ? 'var(--card-muted)' : 'var(--dare)'

  return (
    <div role="region" aria-label="How this dare is going" className="mx-1.5 overflow-hidden rounded-[22px] border-[1.5px] border-[var(--ink)] bg-[var(--card)] sm:mx-0">
      <div className="px-4 pb-4 pt-5" style={{ background: top }}>
        <div className="flex items-start">
          <Side face={creatorFace(dare)} label={role === 'creator' ? 'You' : null} note="Dared" mark={dare.is_official} />
          <div className="relative flex h-[60px] min-w-0 flex-1 items-center justify-center" aria-hidden={reward ? undefined : true}>
            <span className="absolute inset-x-1 top-1/2 border-t-2 border-dashed border-[rgba(23,24,29,0.45)]" />
            <span className="relative flex h-9 items-center gap-1 rounded-full bg-[var(--ink)] px-3 text-[15px] font-extrabold tabular-nums text-[var(--dare)]">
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

      {/* The torn edge: a notch each side and a dashed line between them. */}
      <div className="relative h-0" aria-hidden="true">
        <span className="absolute inset-x-4 top-0 border-t-[1.5px] border-dashed border-[rgba(23,24,29,0.5)]" />
        <span className="absolute -left-[10px] -top-[9px] size-[18px] rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--paper)]" />
        <span className="absolute -right-[10px] -top-[9px] size-[18px] rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--paper)]" />
      </div>

      <ol className="px-4 pb-4 pt-5">
        {steps.map((step, i) => (
          <StepRow key={step.key} step={step} next={steps[i + 1]} video={dare.verification_method === 'video'} />
        ))}
      </ol>
    </div>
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
    <div className="flex w-[92px] shrink-0 flex-col items-center text-center">
      <span className="flex size-[60px] items-center justify-center overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--card)]">
        {everyone ? <Globe className="size-7" strokeWidth={1.8} aria-hidden="true" /> : mark ? <CircleMark size={36} /> : <Avatar name={face?.name ?? 'Someone'} avatarUrl={face?.avatarUrl} size={56} />}
      </span>
      <span className="mt-2 w-full truncate text-[16px] font-extrabold leading-tight tracking-[-0.02em]">{name}</span>
      <span className="mt-0.5 text-[13px] font-medium leading-tight">{note}</span>
    </div>
  )
}

function StepRow({ step, next, video }: { step: DareStep; next?: DareStep; video: boolean }) {
  const { status } = step
  const icon =
    status === 'done' ? (
      <Check className="size-4" strokeWidth={3.2} />
    ) : status === 'stopped' ? (
      <X className="size-4" strokeWidth={3} />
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
      ? 'bg-[var(--ink)] text-[var(--dare)]'
      : status === 'now'
        ? 'bg-[var(--dare)] text-[var(--ink)] border-2 border-[var(--ink)]'
        : status === 'stopped'
          ? 'bg-[var(--muted)] text-white'
          : 'border-[1.5px] border-dashed border-[var(--muted)] text-[var(--muted)]'

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0" aria-current={status === 'now' ? 'step' : undefined}>
      {next && (
        <span
          className={`absolute bottom-0 left-[15px] top-8 border-l-2 ${status === 'done' && next.status !== 'next' ? 'border-[var(--ink)]' : 'border-dashed border-[var(--seat-border)]'}`}
          aria-hidden="true"
        />
      )}
      <span className={`relative flex size-8 shrink-0 items-center justify-center rounded-full ${node}`} aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1 pt-[5px]">
        <p className={`text-[16px] leading-[1.3] tracking-[-0.01em] ${status === 'now' ? 'font-extrabold' : status === 'next' ? 'font-semibold text-[var(--muted)]' : 'font-bold'}`}>{step.title}</p>
        {(step.detail || step.left) && (
          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[13.5px] leading-[1.35] text-[var(--muted)]">
            {step.detail && <p className="min-w-0">{step.detail}</p>}
            {status === 'now' && step.left && (
              <span className="shrink-0 rounded-full bg-[var(--ink)] px-2.5 py-[3px] text-[13px] font-extrabold tabular-nums text-[var(--dare)]">{step.left} left</span>
            )}
          </div>
        )}
      </div>
    </li>
  )
}
