'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { Check, Send, X, Zap } from 'lucide-react'
import Avatar from '@/components/Avatar'
import CircleWatch from '@/components/brand/CircleWatch'
import LogoMark from '@/components/LogoMark'
import { useBackToClose } from '@/hooks/useBackToClose'
import { fireConfetti, stopConfetti } from '@/lib/celebrations'
import { parseApiDate } from '@/lib/dareCountdown'
import type { DareOnSide } from '@/lib/dareOn'
import { clockLeft, creatorFace, firstName, proofWords, recipientFace, timeLeft } from '@/lib/dareView'
import { EASE, SPRING, haptic } from '@/lib/motion'
import { DARE_CHEERS, type DareCheerLine } from '@/lib/dareCheers'
import { useCheerDare } from '@/hooks/useDareMutations'
import type { Dare } from '@/types'

const MAIN = 'flex h-[54px] w-full max-w-[420px] items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[14.5px] font-bold text-white transition active:scale-[0.97]'
const QUIET = 'h-11 px-4 text-[13.5px] font-bold underline underline-offset-4 disabled:opacity-50'

/**
 * Someone said yes to a dare. A full yellow screen, like "Dare sent.": the face of whoever
 * is doing it drops into the watch, a bolt stamps on, and the clock is running. The sender
 * sees it the first time they open the dare after the yes; the doer sees it as they accept.
 */
export default function DareOnBeat({ dare, side, onClose, onGo }: { dare: Dare; side: DareOnSide; onClose: () => void; onGo: () => void }) {
  const reduce = useReduceMotion()
  const [burst, setBurst] = useState(false)
  useBackToClose(true, onClose)

  const creator = creatorFace(dare)
  const doer = recipientFace(dare) ?? { name: 'You' }
  const sender = side === 'creator'
  const other = firstName(sender ? doer.name : creator.name)
  const left = timeLeft(dare.complete_by)
  const share = clockLeft(dare)
  const reward = dare.reward_amount

  useEffect(() => {
    if (reduce) return
    const timer = window.setTimeout(() => {
      haptic(30)
      setBurst(true)
      fireConfetti('medium', { dare: true, y: 0.36 })
    }, 620)
    return () => {
      window.clearTimeout(timer)
      stopConfetti()
    }
  }, [reduce])

  // "Cheer Suman on" opens the lines in place; a tap on one sends it straight to them.
  const cheer = useCheerDare()
  const [picking, setPicking] = useState(false)
  const [sent, setSent] = useState<string | null>(dare.cheer?.text ?? null)
  const send = (line: DareCheerLine, text: string) => {
    if (cheer.isPending) return
    cheer.mutate(
      { dareId: dare.id, line },
      {
        onSuccess: () => {
          setSent(text)
          setPicking(false)
          haptic(20)
          if (!reduce) fireConfetti('small', { dare: true, y: 0.8 })
        },
      },
    )
  }

  const rise = (delay: number) => ({
    initial: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: reduce ? 0 : delay, ease: EASE },
  })

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={sender ? `${other} accepted your dare` : "You're in"}
      data-celebration-open
      className="fixed inset-0 z-[95] flex flex-col overflow-y-auto overflow-x-hidden bg-[var(--dare)] px-5 pb-8 pt-4 text-[var(--ink)]"
      initial={{ opacity: reduce ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <div className="flex items-center justify-between">
        <LogoMark size={20} />
        <button type="button" onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-[var(--navy)] text-white">
          <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>

      <div className="my-auto flex flex-col items-center py-6 text-center">
        <div className="relative" aria-hidden="true">
          {burst &&
            [0, 1].map((i) => (
              <motion.span
                key={i}
                className="absolute inset-0 rounded-full border border-[var(--edge-btn)]"
                initial={{ scale: 1, opacity: 0.55 }}
                animate={{ scale: 1.7 + i * 0.4, opacity: 0 }}
                transition={{ duration: 0.9, delay: i * 0.14, ease: 'easeOut' }}
              />
            ))}
          <motion.div initial={reduce ? false : { scale: 0.3, y: -60, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={{ ...SPRING, stiffness: 260, damping: 15, delay: reduce ? 0 : 0.12 }}>
            <CircleWatch size={184} elapsed={share != null ? 1 - share : 0} endsAt={parseApiDate(dare.complete_by)?.getTime() ?? null}>
              <Avatar name={doer.name} avatarUrl={doer.avatarUrl} size={114} />
            </CircleWatch>
          </motion.div>
          <motion.span
            className="absolute -bottom-1 -right-1 flex size-[62px] items-center justify-center rounded-full border-4 border-[var(--dare)] bg-[var(--navy)]"
            initial={reduce ? { rotate: -10 } : { scale: 2.8, rotate: -40, opacity: 0 }}
            animate={{ scale: 1, rotate: -10, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 15, delay: reduce ? 0 : 0.55 }}
          >
            <Zap className="size-8 text-[var(--dare)]" fill="currentColor" strokeWidth={0} />
          </motion.span>
        </div>

        <motion.h2 {...rise(0.75)} className="mt-6 max-w-full break-words text-[38px] font-bold leading-none tracking-[-0.025em]">
          {sender ? `${other}’s in!` : 'You’re in!'}
        </motion.h2>
        <motion.p {...rise(0.85)} className="mt-2.5 max-w-[310px] text-[15px] font-medium leading-[1.4]">
          {sender ? 'They said yes to your dare. The clock is running.' : dare.is_official ? 'The clock is running. Go get it.' : `${other} knows you said yes. The clock is running.`}
        </motion.p>

        <motion.section {...rise(1)} className="cp-inline mt-6 w-full max-w-[420px] rounded-[22px] bg-[var(--navy)] px-4 py-3.5 text-left text-white [--cp-r:22px]" aria-label="The dare">
          <p className="flex items-center justify-between gap-3 text-[12.5px] font-bold text-[var(--dare)]">
            <span className="flex items-center gap-1.5">
              <Check className="size-4" strokeWidth={3} aria-hidden="true" />
              Dare accepted
            </span>
            {left && <span className="rounded-full bg-[var(--dare)] px-2.5 py-0.5 tabular-nums text-[var(--ink)]">{left} left</span>}
          </p>
          <p className="mt-1.5 line-clamp-3 text-[19px] font-bold leading-[1.15] tracking-[-0.01em]">{dare.title}</p>
          <p className="mt-2 text-[12.5px] leading-[1.4]" style={{ color: '#C9C8CF' }}>
            {sender
              ? `We'll tell you when the proof is in.${reward ? ` You pay ₹${reward} once you mark it done.` : ''}`
              : `Post ${proofWords(dare)} before time runs out.${reward ? ` ₹${reward} is yours when ${other} marks it done.` : ''}`}
          </p>
        </motion.section>
      </div>

      <motion.div {...rise(1.15)} className="flex flex-col items-center gap-1">
        {!sender ? (
          <>
            <button type="button" onClick={onGo} className={MAIN}>
              <Zap className="size-4 text-[var(--dare)]" fill="currentColor" strokeWidth={0} aria-hidden="true" />
              Let&apos;s do it
            </button>
            <button type="button" onClick={onClose} className={QUIET}>
              Later
            </button>
          </>
        ) : sent ? (
          <>
            <p role="status" className="mb-2 flex max-w-[420px] items-start gap-1.5 text-[14px] font-semibold leading-[1.35]">
              <Check className="mt-0.5 size-4 shrink-0 text-[var(--navy)]" strokeWidth={3} aria-hidden="true" />
              <span>Sent to {other}: “{sent}”</span>
            </p>
            <button type="button" onClick={onGo} className={MAIN}>
              See the dare
            </button>
            <button type="button" onClick={onClose} className={QUIET}>
              Done
            </button>
          </>
        ) : picking ? (
          <>
            <div role="group" aria-label={`Pick a cheer for ${other}`} className="grid w-full max-w-[420px] grid-cols-2 gap-2">
              {DARE_CHEERS.map(({ line, text }) => (
                <button
                  key={line}
                  type="button"
                  disabled={cheer.isPending}
                  onClick={() => send(line, text)}
                  className={`flex min-h-[54px] items-center justify-center rounded-[18px] border border-[var(--navy)] px-3 text-[13.5px] font-bold leading-[1.2] transition active:scale-[0.97] ${cheer.isPending && cheer.variables?.line === line ? 'bg-[var(--navy)] text-white' : 'bg-white text-[var(--navy)] disabled:opacity-50'}`}
                >
                  {cheer.isPending && cheer.variables?.line === line ? 'Sending…' : text}
                </button>
              ))}
            </div>
            <button type="button" disabled={cheer.isPending} onClick={() => setPicking(false)} className={QUIET}>
              Not now
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setPicking(true)} className={MAIN}>
              <Send className="size-4" strokeWidth={2.4} aria-hidden="true" />
              Cheer {other} on
            </button>
            <button type="button" onClick={onGo} className={QUIET}>
              See the dare
            </button>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
