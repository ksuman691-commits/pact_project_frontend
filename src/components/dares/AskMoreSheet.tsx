'use client';

import { useEffect, useState } from 'react';
import Sheet, { SheetButton, SheetTitle, sheetInput, sheetLabel } from '@/components/ui/Sheet';
import { useAskMore } from '@/hooks/useDareMutations';

/** The most a dare can carry (the server's REWARD_MAX). */
const REWARD_MAX = 500;

/**
 * "Ask for more": before saying yes, the person dared names a bigger reward,
 * once, with an optional note. The creator agrees, keeps it, or calls it off.
 */
export default function AskMoreSheet({
  isOpen,
  onClose,
  dareId,
  current,
  creatorName,
}: {
  isOpen: boolean;
  onClose: () => void;
  dareId: number;
  /** The reward on the dare now (0 when there is none). */
  current: number;
  creatorName: string;
}) {
  const ask = useAskMore();
  const suggestions = Array.from(new Set([current ? current * 2 : 50, current + 25, current + 50, current + 100]))
    .filter((value) => value > current && value <= REWARD_MAX)
    .sort((a, b) => a - b)
    .slice(0, 3);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (isOpen) {
      setAmount(String(suggestions[0] ?? Math.min(REWARD_MAX, current + 1)));
      setNote('');
    }
    // Only when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const value = Number(amount);
  const valid = Number.isInteger(value) && value > current && value <= REWARD_MAX;
  const hint = !amount
    ? `More than ₹${current}, up to ₹${REWARD_MAX}`
    : value <= current
      ? `Ask for more than ₹${current}`
      : value > REWARD_MAX
        ? `Up to ₹${REWARD_MAX}`
        : `${creatorName} can agree, keep it at ₹${current}, or call it off. You can ask once.`;

  const send = () => {
    if (!valid || ask.isPending) return;
    ask.mutate({ dareId, amount: value, note: note.trim() || undefined }, { onSuccess: onClose });
  };

  return (
    <Sheet open={isOpen} onClose={onClose} label="Ask for more" locked={ask.isPending}>
      <SheetTitle sub={current ? `${creatorName} is offering ₹${current}.` : `${creatorName} didn't put money on this one.`}>Ask for more</SheetTitle>
      <div>
        <label className="flex h-16 items-center gap-1 rounded-[18px] border border-[var(--hairline)] bg-white px-4 focus-within:border-[var(--edge)] focus-within:shadow-[inset_0_0_0_0.75px_var(--ink)]">
          <span className="text-[24px] font-extrabold" aria-hidden="true">₹</span>
          <input
            aria-label="Amount in rupees"
            type="text"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[25px] font-extrabold tabular-nums tracking-[-0.01em] !outline-none focus:ring-0"
          />
        </label>
        {suggestions.length > 0 && (
          <div className="mt-2.5 flex gap-2">
            {suggestions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAmount(String(option))}
                aria-pressed={value === option}
                className="h-11 rounded-full border px-4 text-[13.5px] font-bold tabular-nums"
                style={value === option ? { background: 'var(--navy)', borderColor: 'var(--edge)', color: 'var(--dare)' } : { background: '#FFFFFF', borderColor: 'var(--hairline)' }}
              >
                ₹{option}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 px-1 text-[12.5px] leading-snug text-[var(--muted)]" aria-live="polite">{hint}</p>
      </div>
      <div>
        <label htmlFor="ask-more-why" className={sheetLabel}>Why? Only if you want to.</label>
        <input id="ask-more-why" type="text" value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="It's a big one" className={`${sheetInput} h-12`} />
      </div>
      <SheetButton tone="dare" onClick={send} disabled={!valid || ask.isPending}>
        {ask.isPending ? 'Sending…' : valid ? `Ask for ₹${value}` : 'Ask for more'}
      </SheetButton>
    </Sheet>
  );
}
