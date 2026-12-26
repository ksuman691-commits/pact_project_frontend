'use client'

import ConfirmModal from '@/components/ConfirmModal'
import { slot } from '@/lib/pactWhen'

/** "Delete this moment?", shared by the Moments viewer and the pact card. */
export default function DeleteMomentSheet({ open, day, weekly = false, busy, onCancel, onConfirm }: { open: boolean; day?: number | null; weekly?: boolean; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <ConfirmModal
      isOpen={open}
      onClose={onCancel}
      onConfirm={onConfirm}
      loading={busy}
      title="Delete this moment?"
      description={`It goes for everyone, with its replies and reactions. This can't be undone.${day ? ` ${slot(day, weekly)} won't count as posted unless you have another moment for it.` : ''}`}
      confirmLabel="Delete moment"
      cancelLabel="Keep it"
      destructive
    />
  )
}
