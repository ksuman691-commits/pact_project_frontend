'use client'

import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import Avatar from '@/components/Avatar'
import LogoMark from '@/components/LogoMark'
import { useBackToClose } from '@/hooks/useBackToClose'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { fireConfetti, stopConfetti } from '@/lib/celebrations'
import type { DareOnSide } from '@/lib/dareOn'
import { CHEERS_PER_DARE, creatorFace, firstName, recipientFace, timeLeft } from '@/lib/dareView'
import { EASE, SPRING, haptic } from '@/lib/motion'
import type { Dare } from '@/types'

/** Where each burst goes off, and when: across the page, not one puff in the middle. */
const BURSTS: { at: number; size: 'medium' | 'big'; x: number; y: number }[] = [
  { at: 250, size: 'big', x: 0.5, y: 0.45 },
  { at: 800, size: 'medium', x: 0.15, y: 0.6 },
  { at: 1150, size: 'medium', x: 0.85, y: 0.6 },
  { at: 1800, size: 'big', x: 0.5, y: 0.3 },
]

/**
 * A cheer: a page of confetti (owner, 27 Dec 2026). The sender sees it as they tap Cheer, the
 * person doing the dare when they open it. Nothing to pick or write.
 */
export default function CheerBeat({ dares, side, count, onClose }: { dares: Dare[]; side: DareOnSide; count: number; onClose: () => void }) {
  const reduce = useReduceMotion()
  useBackToClose(true, onClose)
  const dare = dares[0]
  const sender = side === 'creator'
  const people = sender ? dares.map((d) => recipientFace(d) ?? { name: 'Someone' }) : [creatorFace(dare)]
  const names = people.map((face) => firstName(face.name))
  const who = names.length > 2 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(' and ')
  const left = timeLeft(dare.complete_by)
  const more = CHEERS_PER_DARE - count

  useEffect(() => {
    if (reduce) return
    const timers = BURSTS.map(({ at, size, x, y }, i) =>
      window.setTimeout(() => {
        if (i === 0) haptic(30)
        fireConfetti(size, { dare: true, x, y })
      }, at),
    )
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      stopConfetti()
    }
  }, [reduce])

  const rise = (delay: number) => ({
    initial: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: reduce ? 0 : delay, ease: EASE },
  })

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={sender ? 'Cheer sent' : `${who} is cheering you on`}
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
        <motion.div
          className="flex -space-x-6"
          aria-hidden="true"
          initial={reduce ? false : { scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...SPRING, stiffness: 260, damping: 13, delay: reduce ? 0 : 0.12 }}
        >
          {people.slice(0, 3).map((face, i) => (
            <span key={i} className="inline-flex overflow-hidden rounded-full border-[6px] border-white">
              <Avatar name={face.name} avatarUrl={face.avatarUrl} size={people.length > 1 ? 96 : 132} />
            </span>
          ))}
        </motion.div>
        <motion.h2 {...rise(0.35)} className="mt-7 max-w-full text-balance break-words text-[36px] font-bold leading-[1.05] tracking-[-0.025em]">
          {sender ? 'Cheer sent!' : `${who} is cheering you on!`}
        </motion.h2>
        <motion.p {...rise(0.5)} className="mt-3 max-w-[310px] text-[15px] font-medium leading-[1.4]">
          {sender
            ? `${who} will see it on the dare.${more > 0 ? ' You have 1 more cheer before time runs out.' : ' That was your last cheer for this one.'}`
            : `${dare.title}${left ? `. ${left} left` : ''}. You’ve got this.`}
        </motion.p>
      </div>

      <motion.div {...rise(0.65)} className="flex flex-col items-center">
        <button type="button" onClick={onClose} className="flex h-[54px] w-full max-w-[420px] items-center justify-center rounded-full bg-[var(--navy)] text-[14.5px] font-bold text-white transition active:scale-[0.97]">
          {sender ? 'Done' : 'Keep going'}
        </button>
      </motion.div>
    </motion.div>
  )
}
