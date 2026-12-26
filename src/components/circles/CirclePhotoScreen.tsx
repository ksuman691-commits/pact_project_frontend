'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ArrowLeft, Camera, Pencil, Trash2 } from 'lucide-react'
import BodyPortal from '@/components/BodyPortal'
import LogoSpinner from '@/components/LogoSpinner'
import CircleCover from '@/components/circles/CircleCover'
import PhotoPlacer, { COVER_SHAPE, PHOTO_SHAPE } from '@/components/circles/PhotoPlacer'
import { useBackToClose } from '@/hooks/useBackToClose'
import { circleInitials } from '@/lib/circleInitials'
import { lockScroll } from '@/lib/scrollLock'
import { circleAdvancedService } from '@/services/api'

export type CirclePhotoKind = 'photo' | 'cover'
interface Pictures {
  photo_url?: string | null
  cover_url?: string | null
}
interface ScreenProps {
  kind: CirclePhotoKind
  circle: { id: number; name: string } & Pictures
  onClose: () => void
  onChange: (next: Pictures) => void
}

const TITLE: Record<CirclePhotoKind, string> = { cover: 'Cover photo', photo: 'Circle photo' }

/** The saved picture as a file, so it can be moved and zoomed again. Null when the browser may not read it. */
async function savedFile(url: string): Promise<File | null> {
  try {
    // "reload": the copy the page already shows was kept without permission to read it.
    const res = await fetch(url, { cache: 'reload', credentials: 'omit' })
    if (!res.ok) return null
    const blob = await res.blob()
    return new File([blob], 'circle.jpg', { type: blob.type || 'image/jpeg' })
  } catch {
    return null
  }
}

/**
 * One picture of a circle, full screen, for its owner (owner, 26 Dec 2026, after LinkedIn's cover
 * screen): Back and the name on top, the picture in the shape it is shown in, and Edit, Change
 * photo and Delete along the bottom.
 */
export default function CirclePhotoScreen({ kind, ...rest }: Omit<ScreenProps, 'kind'> & { kind: CirclePhotoKind | null }) {
  if (!kind) return null
  return (
    <BodyPortal>
      <Screen key={kind} kind={kind} {...rest} />
    </BodyPortal>
  )
}

function Screen({ kind, circle, onClose, onChange }: ScreenProps) {
  const cover = kind === 'cover'
  const url = cover ? circle.cover_url : circle.photo_url
  const [placing, setPlacing] = useState<{ file: File; unreadable?: boolean } | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState<'open' | 'save' | 'delete' | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const cutRef = useRef<(() => Promise<File>) | null>(null)
  const back = useRef<HTMLButtonElement>(null)

  const stepBack = () => {
    if (busy === 'save' || busy === 'delete') return
    if (placing) setPlacing(null)
    else if (asking) setAsking(false)
    else onClose()
  }
  const stepBackRef = useRef(stepBack)
  useEffect(() => {
    stepBackRef.current = stepBack
  })

  // The phone's Back goes one step at a time: out of placing or the question first, then off the screen.
  useBackToClose(true, onClose)
  useBackToClose(placing !== null || asking, () => {
    setPlacing(null)
    setAsking(false)
  })

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const unlock = lockScroll()
    back.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stepBackRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      unlock()
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  const edit = async () => {
    if (!url || busy) return
    setBusy('open')
    const file = await savedFile(url)
    setBusy(null)
    if (file) setPlacing({ file })
    else toast.error("Couldn't open this photo to edit. Tap Change photo to pick it again.")
  }

  const pick = (file: File | undefined) => {
    if (!file) return
    if (file.type && !file.type.startsWith('image/')) {
      toast.error('Pick a photo')
      return
    }
    setAsking(false)
    setPlacing({ file })
  }

  const save = async () => {
    if (!placing || busy) return
    setBusy('save')
    try {
      // A photo this browser can't draw goes up whole; the server can read it.
      const file = placing.unreadable || !cutRef.current ? placing.file : await cutRef.current()
      const res = cover ? await circleAdvancedService.uploadCover(circle.id, file) : await circleAdvancedService.uploadPhoto(circle.id, file)
      onChange(cover ? { cover_url: res?.data?.cover_url ?? null } : { photo_url: res?.data?.photo_url ?? null })
      setPlacing(null)
      toast.success(cover ? 'Cover updated' : 'Circle photo updated')
    } catch (error: any) {
      const detail = error?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : detail?.message || "Couldn't upload the photo. Try again in a moment.")
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (busy) return
    setBusy('delete')
    try {
      await (cover ? circleAdvancedService.removeCover(circle.id) : circleAdvancedService.removePhoto(circle.id))
      onChange(cover ? { cover_url: null } : { photo_url: null })
      setAsking(false)
      toast.success(cover ? 'Cover deleted' : 'Photo deleted')
    } catch {
      toast.error("Couldn't delete the photo. Try again.")
    } finally {
      setBusy(null)
    }
  }

  const action = 'flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1.5 text-[13px] font-medium transition active:bg-white/10 disabled:opacity-50 [&>svg]:size-6'
  const pill = 'flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[13.5px] font-bold transition active:scale-[0.98] disabled:opacity-60'

  return (
    <div role="dialog" aria-modal="true" aria-label={TITLE[kind]} className="fixed inset-0 z-[100] flex flex-col text-white" style={{ background: '#1B1F23' }}>
      <div className="flex items-center gap-3 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button ref={back} type="button" onClick={stepBack} disabled={busy === 'save' || busy === 'delete'} aria-label="Go back" className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10">
          <ArrowLeft className="size-6" strokeWidth={2} />
        </button>
        <h2 className="min-w-0 truncate text-[16px] font-semibold" style={{ color: '#FFFFFF' }}>{placing ? (cover ? 'Place your cover' : 'Place your photo') : TITLE[kind]}</h2>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {placing ? (
          // The placing tool's own colours, turned for a dark page.
          <div className="mx-auto w-full max-w-2xl px-4" style={{ ['--ink' as string]: '#FFFFFF', ['--muted' as string]: '#D5D7DB', ['--navy' as string]: '#FFFFFF' }}>
            <p className="mb-4 text-center text-[13px] text-white/80">{placing.unreadable ? "This phone can't show a preview of that photo. It can still be uploaded." : 'Drag to move it. Slide to zoom in.'}</p>
            {!placing.unreadable && (
              <PhotoPlacer
                file={placing.file}
                shape={cover ? COVER_SHAPE : PHOTO_SHAPE}
                disabled={busy !== null}
                cutRef={cutRef}
                onUnreadable={() => setPlacing((p) => (p ? { ...p, unreadable: true } : p))}
              />
            )}
          </div>
        ) : cover ? (
          <CircleCover url={url} className="mx-auto aspect-[16/7] w-full max-w-2xl" />
        ) : (
          <span className="mx-auto flex aspect-square w-[min(76vw,340px)] items-center justify-center overflow-hidden rounded-full border border-white/25 bg-[var(--ink)] text-[69px] font-extrabold">
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="" className="size-full object-cover" />
            ) : (
              circleInitials(circle.name)
            )}
          </span>
        )}
      </div>

      <div className="border-t border-white/20 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {placing ? (
          <div className="mx-auto flex max-w-2xl gap-2.5 px-4 pb-1 pt-3">
            <button type="button" onClick={() => setPlacing(null)} disabled={busy !== null} className={`${pill} border border-white/50`}>Cancel</button>
            <button type="button" onClick={() => void save()} disabled={busy !== null} className={`${pill} bg-white text-[var(--ink)]`}>
              {busy === 'save' ? <><LogoSpinner size={18} color="#20232B" />Saving…</> : 'Save'}
            </button>
          </div>
        ) : asking ? (
          <div className="mx-auto max-w-2xl px-4 pb-1 pt-3" role="group" aria-label="Delete this photo?">
            <p className="mb-3 text-center text-[13.5px] font-semibold">{cover ? 'Delete this cover?' : 'Delete this photo?'}</p>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => setAsking(false)} disabled={busy !== null} className={`${pill} border border-white/50`}>Keep it</button>
              <button type="button" onClick={() => void remove()} disabled={busy !== null} className={`${pill} bg-[#D92D32] text-white`}>{busy === 'delete' ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-2xl">
            {url && (
              <button type="button" onClick={() => void edit()} disabled={busy !== null} className={action}>
                <Pencil strokeWidth={1.8} aria-hidden="true" />
                {busy === 'open' ? 'Opening…' : 'Edit'}
              </button>
            )}
            <button type="button" onClick={() => input.current?.click()} disabled={busy !== null} className={action}>
              <Camera strokeWidth={1.8} aria-hidden="true" />
              {url ? 'Change photo' : 'Add photo'}
            </button>
            {url && (
              <button type="button" onClick={() => setAsking(true)} disabled={busy !== null} className={action}>
                <Trash2 strokeWidth={1.8} aria-hidden="true" />
                Delete
              </button>
            )}
          </div>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={cover ? 'Pick the circle cover' : 'Pick the circle photo'}
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}
