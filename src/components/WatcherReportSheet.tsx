'use client'

import toast from 'react-hot-toast'
import { reportWatcher } from '@/lib/api/access'
import ReportSheet from '@/components/ui/ReportSheet'

// The id goes into the message they get: "Asha reported you: spam or ads."
const REASONS = [
  { id: 'rude or abusive comments', label: 'Rude or abusive comments' },
  { id: 'harassing me or others', label: 'Harassing me or others' },
  { id: 'spam or ads', label: 'Spam or ads' },
  { id: 'something else', label: 'Something else' },
] as const

function formatWhen(iso?: string | null) {
  if (!iso) return ''
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`)
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

/**
 * Creator reports someone who paid to watch. First report warns them; a second
 * one made 24+ hours later removes them from the pact.
 */
export default function WatcherReportSheet({
  pactId,
  watcherId,
  watcherName,
  isSecondReport,
  onClose,
  onDone,
}: {
  pactId: number
  watcherId: number
  watcherName: string
  isSecondReport: boolean
  onClose: () => void
  onDone: () => void
}) {
  const first = watcherName.trim().split(/\s+/)[0] || 'them'

  return (
    <ReportSheet
      onClose={onClose}
      title={isSecondReport ? `Report ${first} again` : `Report ${first}`}
      sub={
        isSecondReport
          ? `This removes ${first}. They can't see this pact's moments or ask to watch it again, and they're told why.`
          : `This is a warning: ${first} is told they were reported and why. Report them again after 24 hours and they're removed for good.`
      }
      reasons={REASONS}
      initial={REASONS[0].id}
      action={isSecondReport ? 'Report and remove' : 'Send report'}
      onSend={async (reason) => {
        try {
          const result = await reportWatcher(pactId, watcherId, reason)
          toast.success(result.action === 'removed' ? `${first} was removed from this pact.` : `Reported. ${first} was told.`)
          onDone()
          return true
        } catch (error: any) {
          const detail = error?.response?.data?.detail
          if (detail && typeof detail === 'object') {
            toast.error(`You reported ${first} recently. You can report again after ${formatWhen(detail.can_report_again_at)}.`)
            onDone()
            return true
          }
          toast.error(typeof detail === 'string' ? detail : "Couldn't send that report. Try again.")
          return false
        }
      }}
    />
  )
}
