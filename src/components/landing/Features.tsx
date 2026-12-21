'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Check, Moon, RotateCcw } from 'lucide-react';
import { MarkProgress } from '@/components/brand/CircleMark';

const INK = '#17181D';
const MUTED = '#5A5C63';
const LINE = '#DCD3C1';
const NAVY = '#1F3A93';
const GREEN = '#2E7D5B';
const RED = '#E5363B';

/** Plays once when the card scrolls into view; still for people who turn motion off. */
function useOnView(delay = 0) {
  const reduce = useReducedMotion();
  return (from: Record<string, number>, to: Record<string, number>, extra = 0) =>
    reduce
      ? {}
      : {
          initial: from,
          whileInView: to,
          viewport: { once: true, amount: 0.6 },
          transition: { delay: delay + extra, duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
        };
}

/** A week with a rest day and a missed day, then a comeback that keeps the streak. */
function StreakVisual() {
  const show = useOnView(0.1);
  const week: ('done' | 'rest' | 'missed' | 'back')[] = ['done', 'done', 'rest', 'done', 'missed', 'back', 'done'];
  return (
    <div className="rounded-[16px] border p-3.5" style={{ borderColor: LINE, background: 'var(--paper)' }}>
      <div className="flex items-center gap-1.5">
        {week.map((d, i) => (
          <motion.span
            key={i}
            {...show({ scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1 }, i * 0.06)}
            className="flex h-8 flex-1 items-center justify-center rounded-full"
            style={{
              background: d === 'done' ? GREEN : d === 'back' ? NAVY : d === 'rest' ? '#E7E1D4' : 'transparent',
              border: d === 'missed' ? `1.5px dashed ${MUTED}` : 'none',
              color: d === 'rest' || d === 'missed' ? MUTED : '#fff',
            }}
          >
            {d === 'done' && <Check className="size-3.5" strokeWidth={3} />}
            {d === 'rest' && <Moon className="size-3.5" />}
            {d === 'back' && <RotateCcw className="size-3.5" strokeWidth={2.6} />}
          </motion.span>
        ))}
      </div>
      <div className="mt-2.5 flex items-center justify-between text-[12px] font-semibold" style={{ color: MUTED }}>
        <span>Rest day counts</span>
        <motion.span {...show({ opacity: 0, x: 6 }, { opacity: 1, x: 0 }, 0.55)} className="rounded-full px-2 py-0.5 text-white" style={{ background: NAVY }}>
          Back within 48 h
        </motion.span>
      </div>
    </div>
  );
}

/** A circle's week: who showed up. */
function CircleVisual() {
  const show = useOnView(0.1);
  const people: [string, string, boolean][] = [
    ['M', '#7C3AED', true], ['K', '#0E7490', true], ['S', '#B45309', true],
    ['R', '#BE185D', true], ['A', NAVY, true], ['D', '#6B7280', false],
  ];
  return (
    <div className="flex items-center gap-3 rounded-[16px] border p-3.5" style={{ borderColor: LINE, background: 'var(--paper)' }}>
      <div className="relative size-[88px] shrink-0">
        {people.map(([l, c, done], i) => {
          const a = (i / people.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <motion.span
              key={l}
              {...show({ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }, i * 0.07)}
              className="absolute flex size-[26px] items-center justify-center rounded-full text-[10.5px] font-bold text-white"
              style={{
                left: 31 + Math.cos(a) * 31,
                top: 31 + Math.sin(a) * 31,
                background: done ? c : '#C9C3B6',
                boxShadow: done ? `0 0 0 2px var(--paper), 0 0 0 3.5px ${GREEN}` : '0 0 0 2px var(--paper)',
              }}
            >
              {l}
            </motion.span>
          );
        })}
      </div>
      <div>
        <div className="text-[22px] font-extrabold leading-none" style={{ color: INK }}>5 of 6</div>
        <div className="mt-1 text-[12.5px] leading-snug" style={{ color: MUTED }}>showed up this week in <b style={{ color: INK }}>Book club</b></div>
      </div>
    </div>
  );
}

/** A dare from a friend, with a reward and a progress pie. */
function DareVisual() {
  const show = useOnView(0.1);
  return (
    <motion.div
      {...show({ rotate: -4, y: 8, opacity: 0 }, { rotate: -1.5, y: 0, opacity: 1 })}
      className="rounded-[16px] p-3.5 text-white shadow-[0_10px_24px_rgba(23,24,29,0.16)]"
      style={{ background: INK, rotate: -1.5 }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: '#F4A7A9' }}>Priya dared you</span>
        <MarkProgress value={3 / 7} size={20} color={RED} track="rgba(255,255,255,0.18)" />
      </div>
      <div className="mt-1.5 text-[15px] font-extrabold leading-snug">No sugar for 7 days</div>
      <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold">
        Reward: dinner on me 🍜
      </div>
    </motion.div>
  );
}

const FEATURES = [
  {
    title: 'Streaks that forgive',
    body: 'One rest day a week counts. Miss a day and come back within 48 hours, and you keep most of your streak.',
    Visual: StreakVisual,
  },
  {
    title: 'Circles',
    body: 'Small groups for your gym crew, book club or family. See who showed up this week, and start pacts together.',
    Visual: CircleVisual,
  },
  {
    title: 'Dares',
    body: 'Dare a friend to a 7-day sprint. Offer a reward if they make it. Doing a dare never costs anything.',
    Visual: DareVisual,
  },
];

export default function Features() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {FEATURES.map(({ title, body, Visual }) => (
        <article key={title} className="flex flex-col rounded-[22px] border p-5" style={{ background: 'var(--card)', borderColor: LINE }}>
          <div aria-hidden>
            <Visual />
          </div>
          <h3 className="mt-5 text-[18px] font-extrabold" style={{ color: INK }}>{title}</h3>
          <p className="mt-1.5 text-[14.5px] leading-relaxed" style={{ color: MUTED }}>{body}</p>
        </article>
      ))}
    </div>
  );
}
