'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import toast from 'react-hot-toast'
import BodyPortal from '@/components/BodyPortal'
import { useBackToClose } from '@/hooks/useBackToClose'
import { dayNoteService } from '@/lib/api/dayNotes'

/** A short note on a day with no moment. Never counts as a post. */
export default function DayNoteSheet({
  open,
  onClose,
  pactId,
  day,
  initial,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  pactId: number
  day: number
  initial: string | null
  onSaved: () => void
}) {
  useBackToClose(open, onClose)
  const [text, setText] = useState(initial ?? '')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) setText(initial ?? '')
  }, [open, initial])
  if (!open) return null

  const save = async () => {
    setBusy(true)
    try {
      if (text.trim()) await dayNoteService.save(pactId, day, text.trim())
      else if (initial) await dayNoteService.remove(pactId, day)
      onSaved()
      onClose()
    } catch {
      toast.error("Couldn't save the note. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[75] flex items-end" role="dialog" aria-modal="true" aria-labelledby="day-note-title">
        <button type="button" aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
        <div className="relative mx-auto w-full max-w-md rounded-t-[24px] bg-[var(--paper)] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-[var(--ink)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="day-note-title" className="text-[19px] font-extrabold tracking-[-0.02em]">A note for Day {day}</h2>
              <p className="text-[13px] text-[var(--muted)]">What happened? It shows on the day. It doesn’t count as a post.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-11 shrink-0 items-center justify-center">
              <X className="size-5" />
            </button>
          </div>
          <label className="mt-3 block">
            <span className="sr-only">Note</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 200))}
              rows={3}
              autoFocus
              placeholder="Fever. Back tomorrow."
              className="w-full resize-none rounded-[16px] border border-[var(--hairline)] bg-white px-4 py-3 text-[16px] outline-none focus:border-[var(--ink)]"
            />
          </label>
          <div className="mt-1 text-right text-[12px] text-[var(--muted)]">{text.length}/200</div>
          <button type="button" disabled={busy || (!text.trim() && !initial)} onClick={() => void save()} className="mt-2 h-12 w-full rounded-full bg-[var(--ink)] text-[16px] font-extrabold text-white disabled:opacity-40">
            {busy ? 'Saving…' : text.trim() ? 'Save note' : 'Remove note'}
          </button>
        </div>
      </div>
    </BodyPortal>
  )
}
