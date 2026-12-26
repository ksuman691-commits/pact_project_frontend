'use client';

import React, { useEffect, useState } from 'react';
import { useCreateDareFlow } from '@/context/CreateDareFlowContext';
import { REWARD_MAX } from '@/lib/createDareFlow/toApiPayload';
import { usePaused } from '@/lib/appStatus';
import PausedNote from '@/components/app/PausedNote';
import { FlowFooter } from '@/components/flow/FlowHero';
import SlideToSend from './SlideToSend';

// Small, lucky-number amounts: enough to make it fun, never enough to make it a bet.
const PRESETS = [9, 21, 51, 101];

/**
 * Step 3, Send: the reward and the slide. The clock and the proof are picked on
 * the card itself, a step earlier; the ticket above shows them, with a way back.
 */
export default function TermsStep() {
  const { draft, updateDraft, isSubmitting, submit } = useCreateDareFlow();
  const [custom, setCustom] = useState(draft.rewardAmount != null && !PRESETS.includes(draft.rewardAmount) ? String(draft.rewardAmount) : '');
  const [otherOpen, setOtherOpen] = useState(Boolean(custom));
  const moneyPaused = usePaused('dare_money');
  useEffect(() => {
    if (moneyPaused && draft.rewardAmount != null) updateDraft({ rewardAmount: null });
  }, [moneyPaused, draft.rewardAmount, updateDraft]);

  const who = draft.recipients[0];
  const circle = draft.circle ?? null;
  const everyone = Boolean(draft.open);
  const count = circle ? circle.others : draft.recipients.length;
  const names = draft.recipients.map((r) => (r.full_name || r.username).split(' ')[0]);
  const first = names[0] || 'them';
  const overMax = draft.rewardAmount != null && draft.rewardAmount > REWARD_MAX;

  const amountBtn = (on: boolean) =>
    `h-10 min-w-0 flex-1 whitespace-nowrap rounded-full px-0.5 text-[13px] font-bold max-[359px]:text-[12.5px] transition active:scale-[0.97] ${on ? 'bg-[var(--navy)] text-[var(--dare)]' : 'text-[var(--ink)]'}`;

  const setCustomAmount = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    setCustom(digits);
    updateDraft({ rewardAmount: digits ? Number(digits) : null });
  };

  const sendLabel = `${everyone ? 'Slide to dare everyone' : circle ? `Slide to dare ${circle.name}` : count > 2 ? `Slide to dare ${count} people` : count === 2 ? `Slide to dare ${names[0]} & ${names[1]}` : `Slide to dare ${first}`}${draft.rewardAmount && count <= 1 ? ` for ₹${draft.rewardAmount}` : ''}`;

  return (
    <>
      <div className="pact-step-enter flex flex-1 flex-col px-5">
        <h2 className="text-[22px] font-bold leading-[1.1] tracking-[-0.015em] text-[var(--ink)]">{everyone ? 'Ready to send?' : 'Put something on it?'}</h2>
        <p className="mt-1.5 text-[13px] leading-[1.4] text-[var(--muted)]">{everyone ? `Anyone on CirclePact can take it for the next ${draft.respondByHours} hour${draft.respondByHours === 1 ? '' : 's'}.` : moneyPaused ? 'Optional.' : draft.rewardAmount ? `You pay ${count > 1 ? 'each person who does it' : first} over UPI, only after you see the proof and mark it done. They never pay anything.` : 'Optional. Never offer money for anything risky, harmful or against the law.'}</p>

        <div className="mt-3">
          {everyone ? (
            <p className="text-[13px] leading-[1.45] text-[var(--muted)]">
              Open dares have no reward. Keep it safe: strangers will do this, so nothing risky, harmful or against the law.
            </p>
          ) : (
          <div>
            {moneyPaused ? (
              <PausedNote text={moneyPaused} />
            ) : (
              <>
                <div className="flex gap-1 rounded-full bg-[var(--card)] p-1" style={{ boxShadow: 'inset 0 0 0 0.75px var(--line)' }} role="group" aria-label="Reward amount">
                  <button type="button" aria-pressed={draft.rewardAmount == null && !otherOpen} className={amountBtn(draft.rewardAmount == null && !otherOpen)} onClick={() => { setCustom(''); setOtherOpen(false); updateDraft({ rewardAmount: null }); }}>
                    None
                  </button>
                  {PRESETS.map((amount) => {
                    const on = draft.rewardAmount === amount && !otherOpen;
                    return (
                      <button key={amount} type="button" aria-pressed={on} className={amountBtn(on)} onClick={() => { setCustom(''); setOtherOpen(false); updateDraft({ rewardAmount: amount }); }}>
                        ₹{amount}
                      </button>
                    );
                  })}
                  <button type="button" aria-pressed={otherOpen} className={amountBtn(otherOpen)} onClick={() => { setOtherOpen(true); updateDraft({ rewardAmount: custom ? Number(custom) : null }); }}>
                    Other
                  </button>
                </div>
                {otherOpen && (
                  <label className="mt-2 flex h-12 items-center gap-2 rounded-full bg-[var(--card)] px-4 text-[13.5px]" style={{ boxShadow: 'inset 0 0 0 0.75px var(--edge-btn)' }}>
                    <span className="font-semibold text-[var(--muted)]">₹</span>
                    <input
                      autoFocus
                      inputMode="numeric"
                      value={custom}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder={`Any amount up to ${REWARD_MAX}`}
                      aria-label="Other reward amount in rupees"
                      className="min-w-0 flex-1 bg-transparent text-[var(--ink)] outline-none placeholder:text-[var(--muted)]"
                    />
                  </label>
                )}
                {overMax && <p className="mt-2 text-center text-[12.5px] font-semibold" style={{ color: '#B3261E' }}>The most you can offer is ₹{REWARD_MAX}.</p>}
              </>
            )}
          </div>
          )}
        </div>
      </div>

      <FlowFooter>
        <SlideToSend label={sendLabel} busy={isSubmitting} disabled={(!who && !circle && !everyone) || overMax} onSend={submit} />
        <p className="mt-2 text-center text-[12.5px] text-[var(--muted)]">{everyone ? 'You can close it to new people any time.' : <>You can call it off any time before it&apos;s marked done.</>}</p>
      </FlowFooter>
    </>
  );
}
