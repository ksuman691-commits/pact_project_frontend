'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { RotateCcw, Share2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import CircleMark, { MarkProgress } from '@/components/brand/CircleMark'
import { useBackToClose } from '@/hooks/useBackToClose'
import { fireConfetti, stopConfetti } from '@/lib/celebrations'
import { EASE, haptic } from '@/lib/motion'
import { sharePactCard, type DayMark } from '@/lib/pactShareCard'
import { unitWord, type FinishRule } from '@/lib/finishRule'

export interface PactFinishedData {
  pactId: number
  title: string
  kept: boolean
  daysPosted: number
  restDays: number
  /** What finishing took, in days or weeks. */
  rule: FinishRule
  totalDays: number
  circleId: number | null
  circleName: string | null
  /** First name for the share card: "Suman kept their word." */
  name: string
  /** One mark per day for the card, when the list carried them. */
  days?: DayMark[] | null
}

function Stat({ value, label, delay }: { value: number; label: string; delay: number }) {
  const reduce = useReduceMotion()
  return (
    <motion.div
      className="flex flex-1 flex-col items-start rounded-[16px] px-3 py-2.5"
      style={{ background: 'rgba(255,255,255,0.7)', boxShadow: 'inset 0 0 0 0.75px rgba(23,24,29,0.3)' }}
      initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: reduce ? 0 : delay, ease: EASE }}
    >
      <span className="text-[22px] font-extrabold leading-none tracking-[-0.015em]">{value}</span>
      <span className="mt-1 text-[12px] font-semibold" style={{ color: '#5F6572' }}>
        {label}
      </span>
    </motion.div>
  )
}

/**
 * Shown once, the next time someone opens Home after their pact's last day:
 * the circle closes (kept) or shows how far it got (not kept), the real numbers,
 * and the next step. No guilt either way.
 */
export default function PactFinishedSheet({ data, onClose, onNext }: { data: PactFinishedData; onClose: () => void; onNext: () => void }) {
  const reduce = useReduceMotion()
  useBackToClose(true, onClose)

  const { done: counted, needed, unit } = data.rule
  const share = Math.min(1, needed ? counted / needed : 0)

  useEffect(() => {
    if (!data.kept) return
    const timer = window.setTimeout(() => {
      haptic(40)
      fireConfetti('big', { light: true, y: 0.4 })
    }, reduce ? 0 : 900)
    return () => {
      window.clearTimeout(timer)
      stopConfetti()
    }
  }, [data.kept, reduce])

  const [sharing, setSharing] = useState(false)
  // A story-sized picture of the pact (title, one dot per day, the numbers) for Instagram or WhatsApp.
  const onShare = async () => {
    if (sharing) return
    setSharing(true)
    try {
      await sharePactCard({ ...data, circleName: data.circleName })
    } catch (err: any) {
      if (err?.name !== 'AbortError') toast.error("Couldn't make the picture. Try again.")
    } finally {
      setSharing(false)
    }
  }

  // The small line above already says "Pact ended"; the heading gives the number instead of repeating it.
  const heading = data.kept ? 'You kept it.' : `${counted} of ${needed} ${unitWord(needed, unit)}.`
  const days = (n: number, word = 'day') => `${n} ${word}${n === 1 ? '' : 's'}`
  const posted = unit !== 'day' ? `${days(counted, unit)} posted` : `${days(data.daysPosted)} posted${data.restDays ? ` and ${days(data.restDays, 'rest day')}` : ''}`
  const line = data.kept
    ? `${posted}; you needed ${needed}. ${data.circleName ? `Everyone in ${data.circleName} saw you do it.` : 'Every one of them was you showing up.'}`
    : `${posted}; ${needed} needed to finish. Those ${unit}s still count toward your Circle Score. Go again while it's fresh.`

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={data.kept ? `You kept ${data.title}` : `${data.title} ended`}
      data-celebration-open
      className="fixed inset-0 z-[96] flex flex-col overflow-hidden text-[var(--ink)]"
      style={{ background: 'var(--pacts-bg)' }}
    >
      <div className="flex justify-end px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full" style={{ background: 'rgba(255,255,255,0.6)' }}>
          <X className="size-5" />
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6">
        <div className="flex flex-1 flex-col justify-center">
        <div className="flex justify-center" aria-hidden="true">
          {data.kept ? (
            <span className="rounded-full p-2.5" style={{ background: '#FFFFFF', boxShadow: '0 0 0 0.75px var(--edge-btn)' }}>
              <CircleMark size={112} animation="close" tick />
            </span>
          ) : (
            <span className="flex size-[132px] items-center justify-center rounded-full" style={{ background: '#FFFFFF', boxShadow: '0 0 0 0.75px var(--edge-btn)' }}>
              <MarkProgress value={share} size={110} track="rgba(23,24,29,0.12)" />
            </span>
          )}
        </div>

        <motion.p
          className="mt-6 text-center text-[12.5px] font-bold"
          style={{ color: data.kept ? 'var(--navy)' : '#5F6572' }}
          initial={{ opacity: reduce ? 1 : 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0 : 0.5 }}
        >
          {data.kept ? 'Pact finished' : 'Pact ended'}
        </motion.p>
        <motion.h2
          className="mt-1 text-center text-[31px] font-extrabold leading-[1.05] tracking-[-0.02em]"
          style={{ color: 'var(--ink)' }}
          initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: reduce ? 0 : 0.6, ease: EASE }}
        >
          {heading}
        </motion.h2>
        <p className="mt-2 line-clamp-2 text-center text-[15px] font-bold">{data.title}</p>
        <p className="mt-0.5 text-center text-[12.5px] font-semibold" style={{ color: '#5F6572' }}>{days(data.rule.total, unit)}{data.circleName ? ` · ${data.circleName}` : ''}</p>
        <p className="mx-auto mt-2 max-w-[310px] text-center text-[13px] leading-[1.4]" style={{ color: '#5F6572' }}>
          {line}
        </p>

        <div className="mt-6 flex gap-2.5">
          {unit !== 'day' ? (
            <Stat value={counted} label={`${unit === 'month' ? 'Month' : 'Week'}${counted === 1 ? '' : 's'} posted`} delay={0.8} />
          ) : (
            <Stat value={data.daysPosted} label={data.daysPosted === 1 ? 'Day posted' : 'Days posted'} delay={0.8} />
          )}
          {data.restDays > 0 && <Stat value={data.restDays} label={data.restDays === 1 ? "Rest day" : "Rest days"} delay={0.9} />}
          <Stat value={needed} label="Needed" delay={1} />
        </div>

        </div>

        <div className="flex flex-col gap-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
          <button
            type="button"
            onClick={onNext}
            className="flex h-14 items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[14.5px] font-extrabold text-white transition active:scale-[0.98]"
            style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }}
          >
            {!data.kept && <RotateCcw className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />}
            {data.kept ? 'Start the next one' : 'Go again'}
          </button>
          <button
            type="button"
            onClick={() => void onShare()}
            disabled={sharing}
            className="flex h-12 items-center justify-center gap-2 rounded-full text-[13.5px] font-bold disabled:opacity-60"
            style={{ boxShadow: 'inset 0 0 0 0.75px var(--edge-btn)' }}
          >
            <Share2 className="size-4" strokeWidth={2.4} aria-hidden="true" />
            {sharing ? 'Making your card…' : 'Share'}
          </button>
        </div>
      </div>
    </div>
  )
}
