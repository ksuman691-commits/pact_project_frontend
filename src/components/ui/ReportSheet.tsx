'use client'

import { useId, useState, type ReactNode } from 'react'
import Sheet, { SheetButton, SheetChoices, SheetTitle, sheetInput, sheetLabel } from '@/components/ui/Sheet'

/**
 * Every report in the app: one list of reasons, a note, one red button. The screens only
 * differ in their reasons and in what sending it does.
 */
export default function ReportSheet<T extends string>({
  onClose,
  title,
  sub,
  reasons,
  action,
  onSend,
  initial = null,
  note: noteLimit = 0,
  /** A reason that needs words before it can be sent. */
  noteNeededFor,
  layer,
  children,
}: {
  onClose: () => void
  title: string
  sub: string
  reasons: readonly { id: T; label: string; hint?: string }[]
  action: string
  /** Resolve true when it's sent and the sheet should close. */
  onSend: (reason: T, note: string) => Promise<boolean>
  initial?: T | null
  /** Longest note allowed; 0 leaves the box out. */
  note?: number
  noteNeededFor?: T
  layer?: 'normal' | 'top'
  children?: ReactNode
}) {
  const [reason, setReason] = useState<T | null>(initial)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const noteId = useId()
  const needsNote = reason !== null && reason === noteNeededFor

  const send = async () => {
    if (!reason || busy) return
    setBusy(true)
    const sent = await onSend(reason, note.trim())
    if (sent) onClose()
    else setBusy(false)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      label={title}
      layer={layer}
      locked={busy}
      footer={
        <SheetButton tone="danger" onClick={() => void send()} disabled={!reason || busy || (needsNote && !note.trim())}>
          {busy ? 'Sending…' : action}
        </SheetButton>
      }
    >
      <SheetTitle sub={sub}>{title}</SheetTitle>
      <SheetChoices label="Why are you reporting it?" value={reason} options={reasons} onChange={setReason} />
      {noteLimit > 0 && reason && (
        <div className="cp-pop-in">
          <label htmlFor={noteId} className={sheetLabel}>
            {needsNote ? 'What happened?' : 'Anything else? Only if you want to.'}
          </label>
          <textarea id={noteId} value={note} onChange={(e) => setNote(e.target.value.slice(0, noteLimit))} rows={2} className={`${sheetInput} block resize-none py-3 leading-snug`} />
        </div>
      )}
      {children}
    </Sheet>
  )
}
