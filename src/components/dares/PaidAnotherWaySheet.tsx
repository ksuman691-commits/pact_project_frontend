'use client';

import { useEffect, useState } from 'react';
import UpiRefField from '@/components/tips/UpiRefField';
import Sheet, { SheetButton, SheetTitle } from '@/components/ui/Sheet';
import { useDareRewardStep } from '@/hooks/useDareMutations';
import { upiRefDigits, upiRefOk } from '@/lib/upi';

/** The reward was paid outside the pay sheet: in cash, or to their number in a UPI app. They still confirm it. */
export default function PaidAnotherWaySheet({ dareId, payeeName, amount, open, onClose }: { dareId: number; payeeName: string; amount: number; open: boolean; onClose: () => void }) {
  const step = useDareRewardStep();
  const [upiRef, setUpiRef] = useState('');
  useEffect(() => {
    if (open) setUpiRef('');
  }, [open]);
  const save = async () => {
    try {
      await step.mutateAsync({ dareId, step: 'sent', upiRef: upiRefDigits(upiRef) });
      onClose();
    } catch {
      // The step says what went wrong; the sheet stays open to try again.
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label={`Did you pay ${payeeName} ₹${amount}?`} locked={step.isPending}>
      <SheetTitle sub={`In cash, or to their number in your UPI app. ${payeeName} will be asked to check it arrived.`}>
        Did you pay {payeeName} ₹{amount}?
      </SheetTitle>
      <UpiRefField value={upiRef} onChange={setUpiRef} name={payeeName} disabled={step.isPending} />
      <div className="grid grid-cols-2 gap-2">
        <SheetButton tone="quiet" onClick={onClose} disabled={step.isPending}>Not yet</SheetButton>
        <SheetButton onClick={() => void save()} disabled={step.isPending || !upiRefOk(upiRef)}>{step.isPending ? 'Saving…' : 'Yes, paid'}</SheetButton>
      </div>
    </Sheet>
  );
}
