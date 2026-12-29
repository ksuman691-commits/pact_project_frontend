'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Globe, Images, Lock, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from '@/components/Avatar'
import CircleMark from '@/components/brand/CircleMark'
import MomentGif from '@/components/MomentGif'
import Sheet from '@/components/ui/Sheet'
import { MARK_RED, MARK_START, piePath } from '@/lib/circleMark'
import { GIFS, GIF_CREDIT } from '@/lib/gifs'
import { pactTextService, TEXT_MAX, useRefreshTexts } from '@/lib/api/pactTexts'
import { useAuthStore } from '@/store/auth'

/** Words that weren't posted, per pact: kept until the app is closed, so leaving the sheet by accident loses nothing. */
const drafts = new Map<number, { text: string; gif: string | null }>()

/** The words went up with a photo instead. */
export const forgetDraft = (pactId: number) => void drafts.delete(pactId)

/** What the server said, in words for the person: a plain message, one with a code, or a list of wrong fields. */
function reasonOf(error: any, editing: boolean): string {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (typeof detail?.message === 'string') return detail.message
  return `Couldn't ${editing ? 'save' : 'post'} that. Your words are still here, so try again.`
}

export interface Words {
  text: string
  gif: string | null
}

/** Changing something already posted, on the same page it was written on. */
export interface EditWords extends Words {
  /** "Edit post" */
  title: string
  max?: number
  /** A photo can do without its note; a text can't do without its words. */
  canBeEmpty?: boolean
  placeholder?: string
  /** Shown once the words are emptied. */
  emptyHint?: string
  save: (words: Words) => Promise<unknown>
}

/**
 * Writing on a pact, like writing a short public post: the mark in the corner, your face, and a
 * blank page. A photo or video can still be added; the words then go along as its note.
 */
export default function TextPostSheet({ pactId, pactTitle, when, audience, needed, edit, layer, onClose, onCamera, onFile }: {
  pactId: number
  pactTitle?: string
  /** "Day 5" or "Week 1": the day these words land on. */
  when?: string | null
  /** "Everyone can see it." */
  audience?: string | null
  /** "Day 5" or "week 1" while its photo is still missing. */
  needed?: string | null
  /** Set when changing something already posted. */
  edit?: EditWords
  /** "top" over a full-screen viewer. */
  layer?: 'normal' | 'top'
  onClose: () => void
  /** To the camera, taking the words along. */
  onCamera?: (words: Words) => void
  /** A photo or video from the gallery, with the words as its note. */
  onFile?: (file: File, words: Words) => void
}) {
  const [text, setText] = useState(() => (edit ? edit.text : drafts.get(pactId)?.text ?? ''))
  const [gif, setGif] = useState<string | null>(() => (edit ? edit.gif : drafts.get(pactId)?.gif ?? null))
  const [gifsOpen, setGifsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const refresh = useRefreshTexts()
  const { user } = useAuthStore()
  const box = useRef<HTMLTextAreaElement | null>(null)
  // The sheet draws its insides a moment after it opens: the sizing below has to wait for the box.
  const [drawn, setDrawn] = useState(false)
  const boxRef = useCallback((el: HTMLTextAreaElement | null) => {
    box.current = el
    setDrawn(el != null)
  }, [])
  const page = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const editing = Boolean(edit)
  useEffect(() => {
    if (editing) return
    if (text.trim() || gif) drafts.set(pactId, { text, gif })
    else drafts.delete(pactId)
  }, [editing, pactId, text, gif])
  // Grows with the words; the page around it scrolls, not the box.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const scroller = page.current?.parentElement
    const at = scroller?.scrollTop ?? 0
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
    if (scroller) scroller.scrollTop = at
  }, [text, drawn])
  // Back to a draft: carry on where it stopped.
  useEffect(() => {
    const el = box.current
    el?.setSelectionRange(el.value.length, el.value.length)
  }, [drawn])

  // An older, longer note is never cut.
  const max = edit ? Math.max(edit.max ?? TEXT_MAX, edit.text.length) : TEXT_MAX
  const left = max - text.length
  const words = () => ({ text: text.trim(), gif })
  const changed = !edit || text.trim() !== edit.text.trim() || gif !== edit.gif
  const ready = changed && (Boolean(text.trim()) || Boolean(edit?.canBeEmpty))
  const post = async () => {
    if (!ready || busy) return
    setBusy(true)
    setProblem(null)
    try {
      if (edit) {
        await edit.save(words())
        refresh(pactId)
        toast.success('Saved')
        onClose()
        return
      }
      await pactTextService.create(pactId, text, gif)
      drafts.delete(pactId)
      refresh(pactId)
      toast.success(needed ? `Posted. ${needed.charAt(0).toUpperCase()}${needed.slice(1)} still needs a photo.` : 'Posted')
      onClose()
    } catch (error) {
      setProblem(reasonOf(error, editing))
      setBusy(false)
    }
  }

  const who = audience?.replace(/ can see it\.$/, '')
  const WhoIcon = who === 'Everyone' ? Globe : who === 'Your followers' ? Users : Lock
  const tool = 'flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--navy)] transition active:bg-[#E9EEF8] disabled:opacity-45'

  return (
    <Sheet
      open
      tall
      layer={layer}
      onClose={onClose}
      label={edit ? edit.title : 'Post a text'}
      locked={busy}
      footer={
        <div className="-mx-2 -mt-1.5 -mb-1">
          {gifsOpen && (
            <div role="group" aria-label="Pick a GIF" className="px-2 pb-1 pt-1.5">
              <div className="grid max-h-[196px] grid-cols-5 gap-1 overflow-y-auto overscroll-contain">
                {GIFS.map((item) => (
                  <button key={item.name} type="button" aria-label={item.label} aria-pressed={gif === item.name} onClick={() => { setGif(item.name); setGifsOpen(false); box.current?.focus() }} className={`flex aspect-square items-center justify-center rounded-[14px] transition active:scale-90 ${gif === item.name ? 'bg-[#E9EEF8]' : ''}`}>
                    <MomentGif name={item.name} size={46} />
                  </button>
                ))}
              </div>
              <p className="pt-1.5 text-center text-[11.5px] font-semibold text-[var(--muted)]">{GIF_CREDIT}</p>
            </div>
          )}
          <div className="flex items-center">
            {onFile && (
              <button type="button" onClick={() => file.current?.click()} disabled={busy} aria-label="Add a photo or video" className={tool}>
                <Images className="size-[22px]" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            {onCamera && (
              <button type="button" onClick={() => onCamera(words())} disabled={busy} aria-label="Take a photo or video" className={tool}>
                <Camera className="size-[22px]" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              // The keyboard makes room for the pictures.
              onClick={() => { if (!gifsOpen) box.current?.blur(); setGifsOpen(!gifsOpen) }}
              disabled={busy}
              aria-label="Add a GIF"
              aria-expanded={gifsOpen}
              className={tool}
            >
              <span aria-hidden="true" className={`flex h-[21px] items-center rounded-[6px] border-2 border-[var(--navy)] px-1 text-[11px] font-extrabold leading-none ${gifsOpen ? 'bg-[var(--navy)] text-white' : ''}`}>GIF</span>
            </button>
            {/* The mark fills as you write; the number joins it near the end. */}
            <span className="ml-auto flex items-center gap-2 pr-2 text-[13px] font-bold tabular-nums" style={{ color: left <= 0 ? '#B42318' : 'var(--muted)' }}>
              {left <= 40 && <span aria-hidden="true">{left}</span>}
              {text.length > 0 && (
                <svg width="22" height="22" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="50" fill="#E3E6EB" />
                  <path d={piePath(50, 50, 50, Math.min(1, text.length / max) * 360, MARK_START)} fill={MARK_RED} />
                </svg>
              )}
            </span>
            <span className="sr-only" aria-live="polite">{left <= 20 ? `${left} characters left` : ''}</span>
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const added = event.target.files?.[0]
              event.target.value = ''
              if (added) onFile?.(added, words())
            }}
          />
        </div>
      }
    >
      <div ref={page} className="flex flex-1 flex-col">
        <header className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-[var(--card)] px-4 pb-2.5">
          <CircleMark size={32} animation="draw" title="CirclePact" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-extrabold leading-[1.25] tracking-[-0.01em]">{edit ? edit.title : pactTitle || 'Your pact'}</h2>
            {(when || who) && (
              <p className="mt-px flex items-start gap-1 text-[12.5px] font-semibold leading-[1.3] text-[var(--muted)]">
                {who && <WhoIcon className="mt-[2px] size-3 shrink-0" strokeWidth={2.4} aria-hidden="true" />}
                <span className="line-clamp-2">
                  {who}
                  {who && <span className="sr-only"> can see it</span>}
                  {who && when ? ' · ' : ''}
                  {when}
                </span>
              </p>
            )}
          </div>
          <button type="button" onClick={() => void post()} disabled={busy || !ready} className="h-10 shrink-0 rounded-full bg-[var(--navy)] px-5 text-[14px] font-bold text-white transition active:scale-[0.96] disabled:opacity-40">
            {edit ? (busy ? 'Saving…' : 'Save') : busy ? 'Posting…' : 'Post'}
          </button>
        </header>

        {/* The whole page is the place to write, not only the line with the words. */}
        <div className="flex flex-1 cursor-text gap-3 pt-2" onClick={(event) => { if (!(event.target as HTMLElement).closest('button, textarea')) box.current?.focus() }}>
          <Avatar name={user?.full_name || user?.username || 'You'} avatarUrl={user?.avatar_url || null} size={40} className="shrink-0" />
          <div className="min-w-0 flex-1 pb-3">
            <textarea
              ref={boxRef}
              aria-label="Your words"
              value={text}
              onChange={(event) => { setText(event.target.value.slice(0, max)); setProblem(null) }}
              onFocus={() => setGifsOpen(false)}
              maxLength={max}
              rows={1}
              autoFocus
              disabled={busy}
              placeholder={edit?.placeholder ?? 'How’s it going?'}
              className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 pt-[6px] text-[20px] leading-[1.35] tracking-[-0.005em] text-[var(--ink)] !shadow-none !outline-none placeholder:text-[#7A7C83] disabled:opacity-60"
            />
            {gif && (
              <span className="relative mt-3 inline-flex rounded-[20px] bg-[#F3F5F9] p-3">
                <MomentGif name={gif} size={88} lazy={false} />
                <button type="button" onClick={() => setGif(null)} aria-label="Remove GIF" className="absolute -right-3 -top-3 flex size-11 items-center justify-center">
                  <span className="flex size-6 items-center justify-center rounded-full bg-[var(--ink)] text-white"><X className="size-3.5" strokeWidth={2.8} aria-hidden="true" /></span>
                </button>
              </span>
            )}
          </div>
        </div>

        {problem && <p role="alert" className="mb-1 rounded-[16px] px-4 py-3 text-[13px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{problem}</p>}
        {edit?.emptyHint && edit.text.trim() && !text.trim() && !gif && <p className="text-[12.5px] font-semibold leading-snug text-[var(--muted)]">{edit.emptyHint}</p>}
        {needed && <p className="text-[12.5px] font-semibold leading-snug text-[var(--muted)]">{needed.charAt(0).toUpperCase() + needed.slice(1)} still needs a photo or video. Add one below and your words go with it.</p>}
      </div>
    </Sheet>
  )
}
