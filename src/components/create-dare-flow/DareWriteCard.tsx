'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { Plus, Shuffle, Zap } from 'lucide-react';
import { useCreateDareFlow } from '@/context/CreateDareFlowContext';
import { detectsMultiDayLanguage } from '@/lib/createDareFlow/detectMultiDay';
import { dareLabel } from './DarePreviewTile';
import MultiDayNudge from './MultiDayNudge';

const TITLE_MAX = 80;
const IDEAS = ['Cold shower before 8am', 'No sugar till tomorrow night', 'Phone off at 10pm tonight', '10,000 steps today', 'Run 5k in under 30 minutes', 'Cold shower for 2 minutes', 'Do 30 push-ups before lunch', 'Call an old friend today', 'Cook dinner for your family'];
// Short phones drop the last ideas first, so the rules stay in view (Shuffle still offers them all).
const IDEA_FITS = ['[@media(max-height:660px)]:hidden', '[@media(max-height:690px)]:hidden', '[@media(max-height:760px)]:hidden'];

/** One rule on the card: its name, and the choices as yellow-when-picked pills. */
function RuleRow<T extends string | number>({ name, value, options, onChange }: { name: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-[86px] shrink-0 text-[15px] font-bold">{name}</span>
      <div role="radiogroup" aria-label={name} className="flex min-w-0 flex-1 gap-1.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`h-11 min-w-0 flex-1 rounded-full text-[14.5px] font-bold active:scale-[0.97] ${on ? 'bg-[var(--dare)] text-[var(--ink)]' : 'bg-[#34353C] text-white'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The What step, on the card itself (26 Dec 2026). The dare used to be typed in a white box and
 * copied onto the black card above it; now the card is the box. The rules sit under the
 * tear line, so the last step is only the reward and the slide.
 */
export default function DareWriteCard({ typing, withPeople }: { /** The keyboard is up: only the writing part shows, so it and Next fit above it. */ typing: boolean; /** The person is already named above the card, which leaves less room. */ withPeople: boolean }) {
  const { draft, updateDraft } = useCreateDareFlow();
  const [ideaIndex, setIdeaIndex] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(Boolean(draft.description.trim()));
  const box = useRef<HTMLTextAreaElement>(null);
  const written = Boolean(draft.title.trim());
  const length = draft.title.length;
  // Sounds like more than a day: offer a pact instead. Closed for these words, not for the next ones.
  const text = `${draft.title} ${draft.description}`;
  const [nudgeClosedFor, setNudgeClosedFor] = useState<string | null>(null);
  const showNudge = !typing && nudgeClosedFor !== text && detectsMultiDayLanguage(text);

  // The box takes the free space on the card, and grows past it rather than scroll inside.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.minHeight = '';
    el.style.flex = 'none';
    el.style.height = '0px';
    const needed = el.scrollHeight;
    el.style.height = '';
    el.style.flex = '';
    el.style.minHeight = `${needed}px`;
  }, [draft.title, typing]);

  const shuffle = () => {
    const next = IDEAS[ideaIndex % IDEAS.length] === draft.title ? ideaIndex + 1 : ideaIndex;
    updateDraft({ title: IDEAS[next % IDEAS.length] });
    setIdeaIndex(next + 1);
  };

  return (
    <div
      className="cp-inline mx-auto flex w-full max-w-md grow flex-col rounded-[28px] bg-[var(--ink)] px-[18px] py-[18px] text-white [--cp-r:28px]"
      style={{ boxShadow: '0 3px 0 rgba(23,24,29,0.35)' }}
    >
      <p className="flex items-center gap-1.5 text-[15px] font-bold text-[var(--dare)]">
        <Zap className="cp-zap size-4 shrink-0" fill="currentColor" strokeWidth={0} aria-hidden="true" />
        <span className="truncate">{dareLabel(draft, !withPeople)}</span>
      </p>

      <textarea
        ref={box}
        rows={1}
        maxLength={TITLE_MAX}
        value={draft.title}
        onChange={(e) => updateDraft({ title: e.target.value.replace(/\n/g, ' ') })}
        onKeyDown={(e) => {
          // Done typing: the keyboard goes away and the rules come back.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        enterKeyHint="done"
        placeholder="Tap here and write your dare"
        aria-label="Your dare"
        className={`mt-2 w-full grow resize-none overflow-hidden border-0 bg-transparent p-0 font-bold leading-[1.08] tracking-[-0.03em] text-white caret-[var(--dare)] outline-none !transition-none placeholder:text-[#8F8E97] focus-visible:outline-none ${length > 56 ? 'text-[30px]' : length > 36 ? 'text-[35px]' : 'text-[41px]'}`}
      />

      {showNudge && <MultiDayNudge sourceText={draft.title} onDismiss={() => setNudgeClosedFor(text)} />}

      {!written && !typing && (
        <div className={`mt-2 flex flex-col items-start gap-2 ${withPeople ? '[@media(max-height:860px)]:hidden' : ''}`}>
          {IDEAS.slice(0, 3).map((idea, i) => (
            <button key={idea} type="button" onClick={() => updateDraft({ title: idea })} className={`min-h-11 rounded-full border-[1.5px] border-[#6B6A74] px-4 text-[14.5px] font-semibold text-white active:scale-95 ${IDEA_FITS[i]}`}>
              {idea}
            </button>
          ))}
        </div>
      )}

      {written && !detailsOpen && !typing && (
        <button type="button" onClick={() => setDetailsOpen(true)} className="mt-1 flex min-h-11 items-center gap-1.5 self-start text-[14.5px] font-semibold text-white underline decoration-[#6B6A74] decoration-2 underline-offset-4">
          <Plus className="size-4" strokeWidth={2.6} aria-hidden="true" />
          Add details (optional)
        </button>
      )}
      {detailsOpen && (
        <textarea
          autoFocus={!draft.description}
          rows={3}
          value={draft.description}
          onChange={(e) => updateDraft({ description: e.target.value })}
          placeholder="What counts as done? e.g. a photo at the finish line with the time showing"
          aria-label="Details (optional)"
          className="mt-2 w-full shrink-0 resize-none rounded-[18px] border-[1.5px] border-[#6B6A74] bg-transparent px-3.5 py-2.5 text-[16px] leading-[1.35] text-white caret-[var(--dare)] outline-none placeholder:text-[#A3A2AB] focus:border-[var(--dare)] focus-visible:outline-none"
        />
      )}

      <div className="mt-2 flex items-center justify-between gap-3">
        <button type="button" onClick={shuffle} className="flex h-11 items-center gap-1.5 rounded-full bg-[var(--dare)] px-4 text-[14.5px] font-bold text-[var(--ink)] active:scale-95">
          <Shuffle className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {written ? 'Shuffle again' : 'Shuffle a dare'}
        </button>
        <span className="text-[13px] font-semibold tabular-nums text-[#C9C8CF]">{length}/{TITLE_MAX}</span>
      </div>

      {!typing && (
        <>
          <div aria-hidden="true" className="mb-3 mt-4 h-px shrink-0" style={{ background: 'repeating-linear-gradient(90deg, #5A5962 0 6px, transparent 6px 12px)' }} />
          <h2 className="mb-2 text-[14px] font-semibold text-[#C9C8CF]">Tap to pick the rules</h2>
          <div className="flex flex-col gap-2">
            <RuleRow name={draft.open ? 'Open for' : 'Say yes in'} value={draft.respondByHours} options={[1, 6, 12, 24].map((h) => ({ value: h, label: `${h}h` }))} onChange={(h) => updateDraft({ respondByHours: h })} />
            <RuleRow name="Do it in" value={draft.completeByHours} options={[24, 48].map((h) => ({ value: h, label: `${h}h` }))} onChange={(h) => updateDraft({ completeByHours: h })} />
            <RuleRow
              name="Prove it by"
              value={draft.verificationMethod}
              options={[
                { value: 'photo' as const, label: 'Photo' },
                { value: 'video' as const, label: 'Video' },
              ]}
              onChange={(m) => updateDraft({ verificationMethod: m })}
            />
          </div>
        </>
      )}
    </div>
  );
}
