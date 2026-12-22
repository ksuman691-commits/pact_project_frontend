'use client';

import toast from 'react-hot-toast';
import { pactService, type MomentReportReason } from '@/services/api';
import ReportSheet from '@/components/ui/ReportSheet';

const REASONS: { id: MomentReportReason; label: string; hint: string }[] = [
  { id: 'fake_or_ai', label: 'Fake or made with AI', hint: 'Not really them, or a stock photo' },
  { id: 'offensive', label: 'Offensive', hint: 'Nudity, hate or bullying' },
  { id: 'harmful', label: 'Dangerous', hint: 'Could hurt someone' },
  { id: 'scam', label: 'Scam or fraud', hint: 'Asks for money, or a fake offer' },
  { id: 'spam', label: 'Spam', hint: 'Ads, or the same thing again' },
];

/** Report one moment to the CirclePact team. The person who posted it isn't told who reported. */
export default function ReportMomentSheet({ pactId, proofId, onClose }: { pactId: number; proofId: number; onClose: () => void }) {
  return (
    <ReportSheet
      layer="top"
      onClose={onClose}
      title="Report this moment"
      sub="Our team checks every report. They won't know it was you."
      reasons={REASONS}
      note={300}
      action="Send report"
      onSend={async (reason, note) => {
        try {
          await pactService.reportMoment(pactId, proofId, reason, note);
          toast.success('Thanks. Our team will take a look.');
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
