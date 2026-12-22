'use client';

import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { dareService } from '@/services/api';
import { queryKeys } from '@/lib/queryKeys';
import ReportSheet from '@/components/ui/ReportSheet';

const REASONS = [
  { id: 'scam', label: 'Scam or fraud', hint: 'Asks you to pay, or a fake reward' },
  { id: 'unsafe', label: 'Dangerous', hint: 'Could hurt someone, or illegal' },
  { id: 'mean', label: 'Mean or humiliating', hint: 'Bullying or pressure' },
  { id: 'spam', label: 'Spam', hint: 'Ads, or the same thing again' },
  { id: 'other', label: 'Something else', hint: 'Tell us in your own words' },
] as const;

/**
 * Report a dare. Reporting takes you out of the dare and removes it from your
 * lists; the person who sent it is never told who reported.
 */
export default function ReportDareSheet({ dareId, onClose, onDone }: { dareId: number; onClose: () => void; onDone?: () => void }) {
  const queryClient = useQueryClient();

  return (
    <ReportSheet
      onClose={onClose}
      title="Report this dare"
      sub="They won't know it was you, and leaving won't count against you."
      reasons={REASONS}
      note={500}
      noteNeededFor="other"
      action="Report and leave the dare"
      onSend={async (reason, note) => {
        try {
          await dareService.report(dareId, reason, note);
          toast.success(reason === 'scam' ? "Reported. Don't send any money; we've paused payments on it while we check." : "Reported. It's gone from your dares.");
          await queryClient.invalidateQueries({ queryKey: queryKeys.dares.all });
          onDone?.();
          return true;
        } catch (error: any) {
          const detail = error?.response?.data?.detail;
          toast.error(typeof detail === 'string' ? detail : "Couldn't send that report. Try again.");
          return false;
        }
      }}
    />
  );
}
