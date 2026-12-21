'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Check, Flame, MessageCircle, Moon } from 'lucide-react';
import { MarkProgress } from '@/components/brand/CircleMark';

const INK = '#17181D';
const MUTED = '#5A5C63';
const LINE = '#DCD3C1';
const NAVY = '#1F3A93';
const GREEN = '#2E7D5B';

/**
 * A pact card drawn in CSS, as a friend in your circle sees it: Ananya posted Day 5,
 * and Priya's comment pops in beside it. One story, told from the viewer's side
 * (site review item 11: the old nudge said "Day 5 is waiting" on a day already done).
 */
export default function HeroPreview() {
  const reduce = useReducedMotion();
  const days: ('done' | 'rest' | 'today' | 'later')[] = ['done', 'done', 'rest', 'done', 'today', 'later', 'later'];
  return (
    <figure className="relative mx-auto w-full max-w-[330px]" aria-label="Example: Ananya's pact, Run 3 km every morning, Day 5 of 7, posted 8 minutes ago in the Morning runners circle.">
      <div aria-hidden className="pointer-events-none absolute -inset-6 -z-10 rounded-[40px] opacity-70 blur-2xl" style={{ background: 'radial-gradient(60% 50% at 50% 40%, rgba(31,58,147,0.16), transparent 70%)' }} />
      <div aria-hidden className="overflow-hidden rounded-[26px] shadow-[0_18px_50px_rgba(23,24,29,0.18)]" style={{ background: 'var(--card)', border: `1px solid ${LINE}` }}>
        <div className="flex items-center gap-2.5 px-4 pt-4">
          <span className="flex size-9 items-center justify-center rounded-full text-[14px] font-bold text-white" style={{ background: NAVY }}>A</span>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-bold" style={{ color: INK }}>Ananya</div>
            <div className="text-[12px]" style={{ color: MUTED }}>Morning runners · 8 min ago</div>
          </div>
          <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-extrabold" style={{ background: '#FFF1E6', color: '#C2410C' }}>
            <Flame className="size-3.5" strokeWidth={2.6} /> 4
          </span>
        </div>
        <div
          className="relative mx-3 mt-3 flex aspect-[4/3] items-end overflow-hidden rounded-[20px] p-3.5"
          style={{ background: 'linear-gradient(160deg,#F6B979 0%,#E9825B 45%,#3A3F8F 100%)' }}
        >
          <svg viewBox="0 0 300 160" className="absolute inset-x-0 bottom-0 w-full opacity-40">
            <path d="M0 120 Q60 70 120 105 T240 90 T300 100 V160 H0Z" fill="#1E2257" />
            <path d="M0 140 Q80 110 160 135 T300 125 V160 H0Z" fill="#14173F" />
          </svg>
          <span className="relative flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-bold" style={{ color: INK }}>
            <MarkProgress value={5 / 7} size={13} track="rgba(23,24,29,0.14)" />
            Day 5 of 7
          </span>
        </div>
        <div className="px-4 pb-4 pt-3">
          <div className="text-[17px] font-extrabold" style={{ color: INK }}>Run 3 km every morning</div>
          <div className="mt-3 flex items-center gap-1.5">
            {days.map((d, i) => (
              <motion.span
                key={i}
                className="flex h-7 flex-1 items-center justify-center rounded-full text-[11px] font-bold"
                style={{
                  background: d === 'done' || d === 'today' ? GREEN : d === 'rest' ? '#E7E1D4' : 'transparent',
                  color: d === 'done' || d === 'today' ? '#fff' : MUTED,
                  border: d === 'later' ? `1.5px dashed ${LINE}` : 'none',
                }}
                initial={d === 'today' && !reduce ? { scale: 0.6, opacity: 0.4 } : false}
                animate={d === 'today' && !reduce ? { scale: [0.6, 1.15, 1], opacity: 1 } : undefined}
                transition={{ delay: 0.9, duration: 0.5, ease: 'easeOut' }}
              >
                {d === 'done' || d === 'today' ? <Check className="size-3.5" strokeWidth={3} /> : d === 'rest' ? <Moon className="size-3.5" /> : i + 1}
              </motion.span>
            ))}
          </div>
          <div className="mt-3.5 flex items-center gap-2">
            <div className="flex -space-x-2">
              {[['P', '#7C3AED'], ['K', '#0E7490'], ['R', '#B45309']].map(([l, c]) => (
                <span key={l} className="flex size-6 items-center justify-center rounded-full border-2 text-[10.5px] font-bold text-white" style={{ background: c, borderColor: 'var(--card)' }}>
                  {l}
                </span>
              ))}
            </div>
            <span className="flex items-center gap-1 text-[12.5px]" style={{ color: MUTED }}>
              <MessageCircle className="size-3.5" />
              <b style={{ color: INK }}>Priya, Karan</b> and 2 others
            </span>
          </div>
        </div>
      </div>
      <motion.div
        aria-hidden
        initial={reduce ? false : { opacity: 0, y: 10, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 1.3, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -right-2 top-[40%] flex max-w-[210px] items-start gap-2 rounded-[16px] px-3 py-2.5 shadow-[0_10px_30px_rgba(23,24,29,0.16)] sm:-right-10"
        style={{ background: '#fff', border: `1px solid ${LINE}` }}
      >
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold text-white" style={{ background: '#7C3AED' }}>P</span>
        <span className="text-[12.5px] leading-snug" style={{ color: INK }}>
          <b>Priya</b> on Ananya&apos;s Day 5
          <span className="block" style={{ color: MUTED }}>Two to go. See you at 6 tomorrow 🏃‍♀️</span>
        </span>
      </motion.div>
    </figure>
  );
}
