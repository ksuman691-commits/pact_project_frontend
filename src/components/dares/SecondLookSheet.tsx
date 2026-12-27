'use client';

import { useEffect, useState } from 'react';
import Sheet, { SheetButton, SheetTitle, sheetInput, sheetLabel } from '@/components/ui/Sheet';
import { useAskForSecondLook } from '@/hooks/useDareMutations';

/**
 * "I did do it": the dare was marked not done, and the person who did it answers, once, with an
 * optional note. It goes back to the sender, whose second answer stands.
 */
export default function SecondLookSheet({ dareId, senderName, reward, open, onClose }: { dareId: number; senderName: string; reward: number | null; open: boolean; onClose: () => void }) {
  const ask = useAskForSecondLook();
  const [note, setNote] = useState('');
  useEffect(() => {
    if (open) setNote('');
  }, [open]);

  const send = () => {
    if (ask.isPending) return;
    ask.mutate({ dareId, note: note.trim() || undefined }, { onSuccess: onClose });
  };

  return (
    <Sheet open={open} onClose={onClose} label="I did do it" locked={ask.isPending}>
      <SheetTitle sub={`${senderName} gets your proof again and can mark it done${reward ? ` and pay ₹${reward}` : ''}, or keep it as not done. You can ask once.`}>Ask for a second look?</SheetTitle>
      <div>
        <label htmlFor="second-look-note" className={sheetLabel}>What did they miss? Only if you want to.</label>
        <input id="second-look-note" type="text" value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="Look at the time on the photo" className={`${sheetInput} h-12`} />
      </div>
      <SheetButton onClick={send} disabled={ask.isPending}>
        {ask.isPending ? 'Sending…' : 'I did do it'}
      </SheetButton>
    </Sheet>
  );
}
