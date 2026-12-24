'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ImageIcon, ImagePlus, Trash2 } from 'lucide-react'
import LogoSpinner from '@/components/LogoSpinner'
import CircleCover from '@/components/circles/CircleCover'
import PhotoPlacer, { COVER_SHAPE, PHOTO_SHAPE } from '@/components/circles/PhotoPlacer'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import Sheet, { SheetButton, SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { circleInitials } from '@/lib/circleInitials'
import { circleAdvancedService } from '@/services/api'

type Kind = 'photo' | 'cover'
interface Pictures {
  photo_url?: string | null
  cover_url?: string | null
}

const WORD: Record<Kind, string> = { photo: 'photo', cover: 'cover' }

/** The owner's two pictures for a circle: the round photo and the wide cover. Pick, move into place, done. */
export default function CirclePhotosSheet({ open, onClose, circle, onChange }: {
  open: boolean
  onClose: () => void
  circle: { id: number; name: string } & Pictures
  onChange: (next: Pictures) => void
}) {
  const [picked, setPicked] = useState<{ kind: Kind; file: File; url: string; unreadable?: boolean } | null>(null)
  const [busy, setBusy] = useState<Kind | null>(null)
  const inputs = { photo: useRef<HTMLInputElement>(null), cover: useRef<HTMLInputElement>(null) }
  const cutRef = useRef<(() => Promise<File>) | null>(null)

  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.url)
  }, [picked])

  const pick = (kind: Kind, file: File | undefined) => {
    if (!file) return
    if (file.type && !file.type.startsWith('image/')) {
      toast.error('Pick a photo')
      return
    }
    setPicked({ kind, file, url: URL.createObjectURL(file) })
  }

  const save = async () => {
    if (!picked || busy) return
    const { kind } = picked
    setBusy(kind)
    try {
      // A photo this browser can't draw goes up whole; the server can read it.
      const file = picked.unreadable || !cutRef.current ? picked.file : await cutRef.current()
      const res = kind === 'cover' ? await circleAdvancedService.uploadCover(circle.id, file) : await circleAdvancedService.uploadPhoto(circle.id, file)
      onChange(kind === 'cover' ? { cover_url: res?.data?.cover_url ?? null } : { photo_url: res?.data?.photo_url ?? null })
      setPicked(null)
      toast.success(kind === 'cover' ? 'Cover updated' : 'Circle photo updated')
    } catch (error: any) {
      const detail = error?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : detail?.message || `Couldn't upload the ${WORD[kind]}. Try again in a moment.`)
    } finally {
      setBusy(null)
    }
  }

  const remove = async (kind: Kind) => {
    if (busy) return
    setBusy(kind)
    try {
      await (kind === 'cover' ? circleAdvancedService.removeCover(circle.id) : circleAdvancedService.removePhoto(circle.id))
      onChange(kind === 'cover' ? { cover_url: null } : { photo_url: null })
      toast.success(kind === 'cover' ? 'Cover removed' : 'Photo removed')
    } catch {
      toast.error(`Couldn't remove the ${WORD[kind]}. Try again.`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Sheet open={open} onClose={() => { setPicked(null); onClose() }} label="Circle photos" locked={busy !== null}>
      {picked ? (
        <>
          <SheetTitle sub={picked.unreadable ? "This phone can't show a preview of that photo. It can still be uploaded." : 'Drag to move it. Slide to zoom in.'}>
            {picked.kind === 'cover' ? 'Place your cover' : 'Place your photo'}
          </SheetTitle>
          {!picked.unreadable && (
            <PhotoPlacer
              key={picked.url}
              src={picked.url}
              shape={picked.kind === 'cover' ? COVER_SHAPE : PHOTO_SHAPE}
              disabled={busy !== null}
              cutRef={cutRef}
              onUnreadable={() => setPicked((p) => (p ? { ...p, unreadable: true } : p))}
            />
          )}
          <div className="flex flex-col gap-2.5">
            <SheetButton onClick={() => void save()} disabled={busy !== null}>
              {busy ? <><LogoSpinner size={18} color="#FFFFFF" />Uploading…</> : picked.kind === 'cover' ? 'Use as cover' : 'Use as photo'}
            </SheetButton>
            <SheetButton tone="quiet" onClick={() => setPicked(null)} disabled={busy !== null}>Cancel</SheetButton>
          </div>
        </>
      ) : (
        <>
          <SheetTitle sub="Everyone who opens the circle sees these.">Circle photos</SheetTitle>
          {/* How the two sit together on the page. */}
          <div className="relative mb-9" aria-hidden="true">
            <CircleCover url={circle.cover_url} className="aspect-[16/7] w-full rounded-[20px] border-[1.5px] border-[var(--ink)]" />
            <span className="absolute -bottom-9 left-1/2 flex size-[84px] -translate-x-1/2 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[var(--ink)] text-[24px] font-extrabold text-white">
              {circle.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={circle.photo_url} alt="" className="size-full object-cover" />
              ) : (
                circleInitials(circle.name)
              )}
            </span>
          </div>
          <SheetGroup>
            <SettingsButton icon={<ImagePlus />} title={circle.photo_url ? 'Change photo' : 'Upload photo'} sub="The round one in the middle" onClick={() => inputs.photo.current?.click()} disabled={busy !== null} arrow />
            <SettingsButton icon={<ImageIcon />} title={circle.cover_url ? 'Change cover' : 'Upload cover'} sub="The wide one across the top" onClick={() => inputs.cover.current?.click()} disabled={busy !== null} arrow />
          </SheetGroup>
          {(circle.photo_url || circle.cover_url) && (
            <SheetGroup>
              {circle.photo_url && <SettingsButton icon={<Trash2 />} title={busy === 'photo' ? 'Removing…' : 'Remove photo'} onClick={() => void remove('photo')} disabled={busy !== null} />}
              {circle.cover_url && <SettingsButton icon={<Trash2 />} title={busy === 'cover' ? 'Removing…' : 'Remove cover'} onClick={() => void remove('cover')} disabled={busy !== null} />}
            </SheetGroup>
          )}
        </>
      )}
      {(['photo', 'cover'] as const).map((kind) => (
        <input
          key={kind}
          ref={inputs[kind]}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label={`Pick the circle ${WORD[kind]}`}
          onChange={(e) => {
            pick(kind, e.target.files?.[0])
            e.target.value = ''
          }}
        />
      ))}
    </Sheet>
  )
}
