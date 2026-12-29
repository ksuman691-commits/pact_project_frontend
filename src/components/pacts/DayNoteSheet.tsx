'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Sheet, { SheetButton, SheetTitle, sheetInput } from '@/components/ui/Sheet'
import { dayNoteService } from '@/lib/api/dayNotes'
import type { Per } from '@/lib/finishRule'
import { slot } from '@/lib/pactWhen'

/** A short note on a day with no moment. Never counts as a post. */
export default function DayNoteSheet({
  open,
  onClose,
  pactId,
  day,
  per = false,
  initial,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  pactId: number
  day: number
  per?: Per
  initial: string | null
  onSaved: () => void
}) {
  const [text, setText] = useState(initial ?? '')
  const name = per ? slot(day, per).toLowerCase() : `Day ${day}`
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) setText(initial ?? '')
  }, [open, initial])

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
    <Sheet open={open} onClose={onClose} label={`A note for ${name}`} locked={busy}>
      <SheetTitle sub="What happened? It shows on the day. It doesn't count as a post.">A note for {name}</SheetTitle>
      <div>
        <textarea
          aria-label="Note"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 200))}
          rows={3}
          autoFocus
          placeholder="Fever. Back tomorrow."
          className={`${sheetInput} block resize-none py-3 leading-snug`}
        />
        {/* The count only once it matters. */}
        <p className="mt-1 min-h-[18px] px-1 text-right text-[12.5px] tabular-nums text-[var(--muted)]">{text.length >= 150 ? `${200 - text.length} left` : ''}</p>
      </div>
      <SheetButton tone={text.trim() ? 'primary' : 'danger'} disabled={busy || (!text.trim() && !initial)} onClick={() => void save()}>
        {busy ? 'Saving…' : text.trim() || !initial ? 'Save note' : 'Remove note'}
      </SheetButton>
    </Sheet>
  )
}
