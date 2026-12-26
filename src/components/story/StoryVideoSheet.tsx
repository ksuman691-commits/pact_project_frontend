'use client'

/**
 * Save the story as a video (Phase 3): 15 or 30 seconds, switches for notes, missed
 * days and how it felt. Made on the phone (canvas + MediaRecorder), then shared to an
 * Instagram Story or Reel, a WhatsApp status, or saved. Phones that can't record get
 * a set of pictures instead. No music.
 */
import { useEffect, useRef, useState } from 'react'
import { Camera, Download, Image as ImageIcon, MessageCircle, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useBackToClose } from '@/hooks/useBackToClose'
import { buildBeats, DEFAULT_OPTIONS, fitBeats, type StoryInput } from '@/lib/storyBeats'
import { canRecord, loadAssets, recordStory, storyPictures } from '@/lib/storyRender'

type Made = { kind: 'video'; blob: Blob; url: string } | { kind: 'pictures'; blobs: Blob[] }

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex h-12 w-full items-center justify-between text-left text-[13.5px] font-bold text-[var(--ink)]">
      {label}
      <span className={`relative h-7 w-12 rounded-full transition ${on ? 'bg-[var(--navy)]' : 'bg-[#D9DBE3]'}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-white transition-all ${on ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}

function fileName(title: string, ext: string, n?: number) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'story'
  return `circlepact-${slug}${n != null ? `-${n}` : ''}.${ext}`
}

async function shareFiles(files: File[], link: string, text?: string) {
  // Copy the link first so it can go on a Link sticker in Instagram.
  try {
    await navigator.clipboard?.writeText(link)
  } catch {
    // Optional.
  }
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share(text ? { files, text } : { files })
    } catch {
      // Closed the sheet.
    }
    return true
  }
  return false
}

function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 4000)
}

export default function StoryVideoSheet({ open, onClose, input, link, privatePact }: { open: boolean; onClose: () => void; input: StoryInput; link: string; privatePact: boolean }) {
  useBackToClose(open, onClose)
  const [seconds, setSeconds] = useState<15 | 30>(15)
  const [notes, setNotes] = useState(!privatePact)
  const [missed, setMissed] = useState(true)
  const [feelings, setFeelings] = useState(true)
  const [progress, setProgress] = useState<number | null>(null)
  const [made, setMade] = useState<Made | null>(null)
  const abort = useRef<AbortController | null>(null)

  useEffect(() => {
    if (open) return
    abort.current?.abort()
    setProgress(null)
    setMade((m) => {
      if (m?.kind === 'video') URL.revokeObjectURL(m.url)
      return null
    })
  }, [open])

  if (!open) return null

  const make = async () => {
    const beats = buildBeats(input, { ...DEFAULT_OPTIONS, notes, missed, feelings, maxDays: seconds === 15 ? 8 : 18 })
    const timeline = fitBeats(beats, seconds)
    setProgress(0)
    const assets = await loadAssets(timeline.map((t) => t.beat))
    if (canRecord()) {
      const controller = new AbortController()
      abort.current = controller
      try {
        const blob = await recordStory(timeline, assets, setProgress, controller.signal)
        setMade({ kind: 'video', blob, url: URL.createObjectURL(blob) })
        setProgress(null)
        return
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') {
          setProgress(null)
          return
        }
        // Fall through to pictures.
      }
    }
    const blobs = await storyPictures(timeline, assets)
    setProgress(null)
    if (!blobs.length) {
      toast.error("Couldn't make your story here. Try again on your phone.")
      return
    }
    toast("This phone can't make videos here, so we made pictures.")
    setMade({ kind: 'pictures', blobs })
  }

  const files = (): File[] => {
    if (!made) return []
    if (made.kind === 'video') {
      const ext = made.blob.type.includes('mp4') ? 'mp4' : 'webm'
      return [new File([made.blob], fileName(input.title, ext), { type: made.blob.type })]
    }
    return made.blobs.map((b, i) => new File([b], fileName(input.title, 'png', i + 1), { type: 'image/png' }))
  }

  const save = () => {
    files().forEach((f) => download(f, f.name))
    toast.success(made?.kind === 'video' ? 'Video saved' : 'Pictures saved')
  }

  const share = async (where: 'instagram' | 'whatsapp') => {
    const list = files()
    const shared = await shareFiles(list, link, where === 'whatsapp' ? `${input.title} ${link}` : undefined)
    if (shared) {
      if (where === 'instagram') toast.success('Link copied: add it with a Link sticker')
      return
    }
    save()
    toast(where === 'instagram' ? 'Saved. Open Instagram and add it to your story.' : 'Saved. Open WhatsApp and add it to your status.')
  }

  const busy = progress != null

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55" onClick={busy ? undefined : onClose}>
      <div
        className="w-full max-w-[480px] rounded-t-[26px] bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4"
        style={{ boxShadow: '0 -2px 0 #20232B' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Save as video"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-extrabold tracking-[-0.01em] text-[var(--ink)]">{made ? 'Your story' : 'Save as video'}</h2>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="flex size-9 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)]">
            <X className="size-4" />
          </button>
        </div>

        {!made && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-[14px] bg-[var(--paper)] p-1" role="radiogroup" aria-label="Length">
              {([15, 30] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={seconds === s}
                  disabled={busy}
                  onClick={() => setSeconds(s)}
                  className={`h-10 rounded-[11px] text-[13.5px] font-extrabold ${seconds === s ? 'bg-white text-[var(--ink)] shadow-[0_0_0_0.75px_#20232B]' : 'text-[var(--muted)]'}`}
                >
                  {s} seconds
                </button>
              ))}
            </div>
            <div className="mt-2 divide-y divide-[#EEF0F4]">
              <Switch label="Notes" on={notes} onChange={setNotes} />
              <Switch label="Missed days" on={missed} onChange={setMissed} />
              {/* Only on posts from before December 2026; the app no longer asks. */}
              {input.moments.some((m) => m.feeling != null) && <Switch label="How it felt" on={feelings} onChange={setFeelings} />}
            </div>
            {busy ? (
              <div className="mt-4">
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--paper)]">
                  <div className="h-full rounded-full bg-[var(--navy)] transition-[width]" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[12.5px] font-semibold text-[var(--muted)]">
                  <span>Making your video… keep this screen open</span>
                  <button type="button" onClick={() => abort.current?.abort()} className="font-extrabold text-[var(--ink)]">
                    Stop
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void make()}
                className="mt-4 flex h-[52px] w-full items-center justify-center rounded-[16px] bg-[var(--navy)] text-[14.5px] font-extrabold text-white"
              >
                Make the video
              </button>
            )}
            <p className="mt-2.5 text-center text-[12px] font-semibold text-[var(--muted)]">Made on your phone. Only your own moments. No music.</p>
          </>
        )}

        {made && (
          <>
            <div className="mt-4 flex justify-center">
              {made.kind === 'video' ? (
                <video src={made.url} autoPlay muted loop playsInline className="h-[300px] rounded-[16px] bg-black" style={{ aspectRatio: '9 / 16', boxShadow: '0 0 0 0.75px var(--edge-btn)' }} />
              ) : (
                <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--muted)]">
                  <ImageIcon className="size-5" aria-hidden="true" />
                  {made.blobs.length} pictures ready
                </div>
              )}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <button type="button" onClick={() => void share('instagram')} className="flex h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] bg-[var(--paper)] text-[12px] font-extrabold text-[var(--ink)]">
                <Camera className="size-5" aria-hidden="true" />
                Instagram
              </button>
              <button type="button" onClick={() => void share('whatsapp')} className="flex h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] bg-[var(--paper)] text-[12px] font-extrabold text-[var(--ink)]">
                <MessageCircle className="size-5" aria-hidden="true" />
                WhatsApp status
              </button>
              <button type="button" onClick={save} className="flex h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] bg-[var(--paper)] text-[12px] font-extrabold text-[var(--ink)]">
                <Download className="size-5" aria-hidden="true" />
                Save
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMade((m) => {
                if (m?.kind === 'video') URL.revokeObjectURL(m.url)
                return null
              })}
              className="mt-3 h-11 w-full text-[13px] font-extrabold text-[var(--muted)]"
            >
              Make another
            </button>
          </>
        )}
      </div>
    </div>
  )
}
