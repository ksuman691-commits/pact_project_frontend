'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import toast from 'react-hot-toast'
import MomentGif from '@/components/MomentGif'
import Sheet, { SheetButton, SheetTitle, sheetInput } from '@/components/ui/Sheet'
import { GIFS, GIF_CREDIT } from '@/lib/gifs'
import { pactTextService, TEXT_MAX, useRefreshTexts } from '@/lib/api/pactTexts'

/** Words that weren't posted, per pact: kept until the app is closed, so leaving the sheet by accident loses nothing. */
const drafts = new Map<number, { text: string; gif: string | null }>()

/** What the server said, in words for the person: a plain message, one with a code, or a list of wrong fields. */
function reasonOf(error: any): string {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (typeof detail?.message === 'string') return detail.message
  return "Couldn't post that. Your words are still here, so try again."
}

/** Post words on a pact without a photo. It says up front that the photo is still needed. */
export default function TextPostSheet({ pactId, pactTitle, audience, needed, onClose, onCamera }: {
  pactId: number
  pactTitle?: string
  /** "Everyone can see it." */
  audience?: string | null
  /** "Day 5" or "week 1" while its photo is still missing. */
  needed?: string | null
  onClose: () => void
  /** Back to the camera. */
  onCamera?: () => void
}) {
  const [text, setText] = useState(() => drafts.get(pactId)?.text ?? '')
  const [gif, setGif] = useState<string | null>(() => drafts.get(pactId)?.gif ?? null)
  const [gifsOpen, setGifsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const refresh = useRefreshTexts()
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (text.trim() || gif) drafts.set(pactId, { text, gif })
    else drafts.delete(pactId)
  }, [pactId, text, gif])
  // Grows with the words, up to about eight lines.
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight + 2, 224)}px`
  }, [text])

  const left = TEXT_MAX - text.length
  const post = async () => {
    if (!text.trim() || busy) return
    setBusy(true)
    setProblem(null)
    try {
      await pactTextService.create(pactId, text, gif)
      drafts.delete(pactId)
      refresh(pactId)
      toast.success(needed ? `Posted. ${needed.charAt(0).toUpperCase()}${needed.slice(1)} still needs a photo.` : 'Posted')
      onClose()
    } catch (error) {
      setProblem(reasonOf(error))
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      label="Post a text"
      locked={busy}
      footer={
        <SheetButton onClick={() => void post()} disabled={busy || !text.trim()}>
          {busy ? 'Posting…' : 'Post'}
        </SheetButton>
      }
    >
      <SheetTitle
        sub={pactTitle}
        right={onCamera && <button type="button" onClick={onCamera} disabled={busy} className="-my-2.5 h-11 shrink-0 px-1 text-[13.5px] font-bold text-[var(--navy)]">Camera</button>}
      >
        Post a text
      </SheetTitle>
      <div>
        <textarea
          ref={box}
          aria-label="Your words"
          value={text}
          onChange={(event) => { setText(event.target.value.slice(0, TEXT_MAX)); setProblem(null) }}
          maxLength={TEXT_MAX}
          rows={4}
          autoFocus
          disabled={busy}
          placeholder="How is it going?"
          className={`${sheetInput} block min-h-[112px] resize-none py-3 leading-[1.4]`}
        />
        <div className="mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setGifsOpen((open) => !open)}
            aria-expanded={gifsOpen}
            className={`h-11 shrink-0 rounded-full px-4 text-[13px] font-extrabold ${gifsOpen ? 'bg-[var(--navy)] text-white' : 'bg-[#E9EEF8] text-[var(--navy)]'}`}
          >
            GIF
          </button>
          {gif && (
            <span className="relative flex items-center">
              <MomentGif name={gif} size={44} lazy={false} />
              <button type="button" onClick={() => setGif(null)} aria-label="Remove GIF" className="flex size-11 items-center justify-center text-[var(--muted)]">
                <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
              </button>
            </span>
          )}
          <span className="ml-auto text-[12.5px] font-semibold tabular-nums text-[var(--muted)]">
            {text.length}/{TEXT_MAX}
          </span>
          <span className="sr-only" aria-live="polite">{left <= 20 ? `${left} characters left` : ''}</span>
        </div>
      </div>
      {gifsOpen && (
        <div role="group" aria-label="Pick a GIF">
          <div className="grid max-h-[208px] grid-cols-5 gap-1 overflow-y-auto overscroll-contain">
            {GIFS.map((item) => (
              <button key={item.name} type="button" aria-label={item.label} aria-pressed={gif === item.name} onClick={() => { setGif(item.name); setGifsOpen(false) }} className={`flex aspect-square items-center justify-center rounded-[14px] transition active:scale-90 ${gif === item.name ? 'bg-[#E9EEF8]' : ''}`}>
                <MomentGif name={item.name} size={46} />
              </button>
            ))}
          </div>
          <p className="pt-1.5 text-center text-[11.5px] font-semibold text-[var(--muted)]">{GIF_CREDIT}</p>
        </div>
      )}
      {problem && <p role="alert" className="rounded-[16px] px-4 py-3 text-[13px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{problem}</p>}
      <p className="px-1 text-[13px] leading-snug text-[var(--muted)]">
        {[audience, needed ? `A photo or video is still needed for ${needed.replace(' ', '\u00a0')}.` : "It doesn't count as your photo."].filter(Boolean).join(' ')}
      </p>
    </Sheet>
  )
}
