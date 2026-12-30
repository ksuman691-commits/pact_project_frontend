'use client'

import { getInitials } from '@/components/Avatar'
import ProfileLink, { OverlayClose } from '@/components/ProfileLink'
import { lockScroll } from '@/lib/scrollLock'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Flag, MessageCircle, Play, Send, MoreHorizontal, Pencil, Trash2, Volume2, VolumeX } from 'lucide-react'
import toast from 'react-hot-toast'
import FitMedia from '@/components/media/FitMedia'
import { HIDE_AT_MOST_FULL, useFit } from '@/components/media/fit'
import DeleteMomentSheet from '@/components/stories/DeleteMomentSheet'
import EditNoteSheet, { type NoteTarget } from '@/components/stories/EditNoteSheet'
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import ReportMomentSheet from '@/components/stories/ReportMomentSheet'
import { useDeleteMoment } from '@/hooks/useStories'
import { useAuthStore } from '@/store/auth'
import MomentGif from '@/components/MomentGif'
import LikeButton from '@/components/LikeButton'
import { AvatarFlame } from '@/components/fire/LivingFlame'
import { shareUrl } from '@/lib/siteUrl'
import type { Per } from '@/lib/finishRule'
import { slot, slotOf } from '@/lib/pactWhen'

export interface ViewerMoment {
  id: number | string
  url?: string
  type?: string
  description?: string
  /** The GIF added to it (lib/gifs.ts). */
  gif?: string | null
  /** Comments on this photo, its note and replies included. */
  commentCount?: number
  day?: number
  uploadedAt?: string
  username?: string
  authorName?: string
  avatarUrl?: string
  onFire?: boolean | null
  userId?: number | string
  /** How the day felt: 1 easy … 4 brutal. */
  feeling?: number | null
  /** The day's number (km, pages…). */
  metric?: number | null
}

interface MomentViewerProps {
  moments: ViewerMoment[]
  startIndex: number
  pactId: number
  /** The pact's name, shown in the top bar. */
  title?: string
  /** When set (opened from the feed), the pact's name links to its page. */
  pactHref?: string
  likeCount: number
  liked: boolean
  /** The pact's length, for "Day 28 of 30" in the header. */
  totalDays?: number
  /** A weekly or monthly pact: weeks or months, not days. */
  per?: Per
  /** Comments on the pact, shown under the comment button. */
  commentCount?: number
  onClose: () => void
  onIndexChange: (index: number) => void
  onComment: () => void
}

const SOFT = 'rgba(255,255,255,0.78)'
const SHADE_TOP = 'linear-gradient(to bottom, rgba(0,0,0,0.5), rgba(0,0,0,0))'
const SHADE_BOTTOM = 'linear-gradient(to top, rgba(0,0,0,0.7), rgba(0,0,0,0.3) 55%, rgba(0,0,0,0))'
const GLASS: React.CSSProperties = { background: 'rgba(23,24,29,0.4)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', border: '0.5px solid rgba(255,255,255,0.18)' }
const SHADOW: React.CSSProperties = { filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.5))' }

function when(iso?: string) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return sameDay ? `Today · ${time}` : `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ${time}`
}

function Avatar({ moment }: { moment: ViewerMoment }) {
  const [broken, setBroken] = useState(false)
  const letter = getInitials(moment.authorName || moment.username)
  return (
    <span className="relative flex shrink-0">
      <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[12.5px] font-extrabold text-white" style={{ background: '#243B70', boxShadow: '0 0 0 2px rgba(255,255,255,0.85)' }}>
        {moment.avatarUrl && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={moment.avatarUrl} alt="" className="size-full object-cover" onError={() => setBroken(true)} />
        ) : (
          letter
        )}
      </span>
      {moment.onFire && <AvatarFlame size={32} />}
    </span>
  )
}

/** A video in the feed: plays (muted until you ask) while it's on screen, loops, pauses when scrolled away. */
function FeedVideo({ src, muted, onToggleSound }: { src?: string; muted: boolean; onToggleSound: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [blocked, setBlocked] = useState(false)
  const { frameRef, onShape, whole } = useFit(HIDE_AT_MOST_FULL)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.6) void video.play().then(() => setBlocked(false)).catch(() => setBlocked(true))
        else video.pause()
      },
      { threshold: [0, 0.6, 1] },
    )
    io.observe(video)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (ref.current) ref.current.muted = muted
  }, [muted])
  return (
    <div ref={frameRef} className="relative size-full">
      <video
        ref={ref}
        src={src}
        playsInline
        loop
        muted={muted}
        preload="metadata"
        className={`size-full ${whole ? 'object-contain' : 'object-cover'}`}
        onLoadedMetadata={(event) => onShape(event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
      />
      <button
        type="button"
        onClick={onToggleSound}
        aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        className="absolute right-3 top-[64px] z-10 flex size-10 items-center justify-center rounded-full text-white"
        style={{ background: 'rgba(0,0,0,0.55)' }}
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>
      {blocked && (
        <button
          type="button"
          aria-label="Play video"
          onClick={() => void ref.current?.play().then(() => setBlocked(false)).catch(() => {})}
          className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black"
        >
          <Play className="ml-1 size-6 fill-current" />
        </button>
      )}
    </div>
  )
}

/**
 * A pact's moments full screen, edge to edge, one per screen, scrolling (with snap)
 * through the days like Reels. Kept out of the photo's way: a slim header (who, when,
 * which day), like / comment / share on a rail at the right edge, and a short caption
 * at the bottom. Tap anywhere to hide all of it and see just the photo; tap again to
 * bring it back. Opens at the moment you tapped; nothing moves on by itself.
 */
export default function MomentViewer({ moments, startIndex, pactId, title, pactHref, likeCount, liked, totalDays, per = false, commentCount = 0, onClose, onIndexChange, onComment }: MomentViewerProps) {
  const me = useAuthStore((state) => state.user)
  const router = useRouter()
  const { remove: removeMoment, deleting } = useDeleteMoment()
  const [muted, setMuted] = useState(true)
  const [failed, setFailed] = useState<Set<string>>(() => new Set())
  // Photos taller than wide fill the screen; wide ones fit inside it.
  const [deleteTarget, setDeleteTarget] = useState<ViewerMoment | null>(null)
  const [menuTarget, setMenuTarget] = useState<ViewerMoment | null>(null)
  const [editTarget, setEditTarget] = useState<NoteTarget | null>(null)
  const [reportTarget, setReportTarget] = useState<ViewerMoment | null>(null)
  // Tap the photo: everything on it hides, so you see the whole picture.
  const [chromeHidden, setChromeHidden] = useState(false)
  const toggleChrome = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('button, a')) return
    setChromeHidden((hidden) => !hidden)
  }
  const scrollRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<number, HTMLElement>>(new Map())
  const historyOwned = useRef(false)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const onIndexRef = useRef(onIndexChange)
  onIndexRef.current = onIndexChange

  const close = useCallback(() => {
    if (historyOwned.current && window.history.state?.momentViewer) {
      window.history.back()
      return
    }
    onClose()
  }, [onClose])

  // One history entry for the viewer's lifetime, so the phone's back button closes it.
  useEffect(() => {
    const unlock = lockScroll()
    window.history.pushState({ ...(window.history.state || {}), momentViewer: true }, '')
    historyOwned.current = true
    const onPopState = () => {
      historyOwned.current = false
      onCloseRef.current()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('popstate', onPopState)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      unlock()
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Open at the moment that was tapped.
  useEffect(() => {
    const el = itemRefs.current.get(startIndex)
    if (el && scrollRef.current) scrollRef.current.scrollTop = el.offsetTop
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the page which moment is on screen (it highlights that day).
  useEffect(() => {
    const root = scrollRef.current
    if (!root) return
    const io = new IntersectionObserver(
      (entries) => {
        const best = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (best) onIndexRef.current(Number((best.target as HTMLElement).dataset.index))
      },
      { root, threshold: [0.5, 0.75] },
    )
    itemRefs.current.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [moments.length])

  // Going to the pact page: close first (popping the viewer's history entry), then navigate.
  const openPact = (event: React.MouseEvent) => {
    if (!pactHref) return
    event.preventDefault()
    let done = false
    const go = () => {
      if (done) return
      done = true
      window.removeEventListener('popstate', go)
      router.push(pactHref)
    }
    window.addEventListener('popstate', go)
    window.setTimeout(go, 700)
    close()
  }

  const share = async () => {
    const url = shareUrl(`/pacts/${pactId}`)
    try {
      if (navigator.share) await navigator.share({ url, title: title || 'CirclePact' })
      else {
        await navigator.clipboard.writeText(url)
        toast.success('Link copied')
      }
    } catch {
      // Closing the share sheet is not an error.
    }
  }

  if (moments.length === 0) return null

  return (
    <div role="dialog" aria-modal="true" aria-label="Moments" className="fixed inset-0 z-[100] bg-black text-white">

      <div ref={scrollRef} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain" style={{ scrollbarWidth: 'none' }}>
        {moments.map((moment, i) => {
          const mine = me?.id != null && moment.userId != null && Number(moment.userId) === me.id
          const broken = moment.url ? failed.has(moment.url) : true
          const stamp = when(moment.uploadedAt)
          const name = moment.authorName || moment.username || 'Member'
          return (
            <article
              key={moment.id}
              data-index={i}
              ref={(el) => {
                if (el) itemRefs.current.set(i, el)
                else itemRefs.current.delete(i)
              }}
              className="relative h-[100dvh] w-full snap-start snap-always overflow-hidden bg-black"
              aria-label={slot(moment.day ?? i + 1, per)}
              onClick={toggleChrome}
            >
              {moment.type === 'video' ? (
                <FeedVideo src={moment.url} muted={muted} onToggleSound={() => setMuted((m) => !m)} />
              ) : !broken ? (
                <FitMedia
                  src={moment.url as string}
                  alt={moment.description || `Day ${moment.day ?? i + 1} moment`}
                  hideAtMost={HIDE_AT_MOST_FULL}
                  loading={Math.abs(i - startIndex) <= 1 ? 'eager' : 'lazy'}
                  onError={() => moment.url && setFailed((prev) => new Set(prev).add(moment.url as string))}
                />
              ) : (
                <div className="flex size-full items-center justify-center text-[13px]" style={{ color: SOFT }}>This photo couldn&apos;t load.</div>
              )}

              {/* A slim header: back, who posted, when and which day, delete or report. */}
              <div
                className={`absolute inset-x-0 top-0 z-10 flex items-center gap-2 px-1.5 pb-8 transition-opacity duration-200 ${chromeHidden ? 'pointer-events-none opacity-0' : ''}`}
                style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))', background: SHADE_TOP }}
              >
                <button type="button" aria-label="Close moments" onClick={close} className="flex size-11 shrink-0 items-center justify-center rounded-full">
                  <ChevronLeft className="size-6" strokeWidth={2.4} />
                </button>
                <OverlayClose.Provider value={close}>
                  <ProfileLink username={moment.username} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-white">
                    <Avatar moment={moment} />
                    <span className="min-w-0 flex-1 leading-tight" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.5)' }}>
                      <span className="block truncate text-[13px] font-extrabold">{name}</span>
                      {stamp && <span className="block truncate text-[12px] font-semibold" style={{ color: SOFT }}>{stamp}</span>}
                    </span>
                  </ProfileLink>
                </OverlayClose.Provider>
                {moment.day != null && (
                  <span className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold tabular-nums" style={GLASS}>
                    {per ? slotOf(moment.day, totalDays, per) : `Day ${moment.day}${totalDays && moment.day > 0 ? `/${totalDays}` : ''}`}
                  </span>
                )}
                {typeof moment.id === 'number' && mine && (
                  <button type="button" aria-label={`More about your ${slot(moment.day ?? i + 1, per)} moment`} aria-haspopup="dialog" onClick={() => setMenuTarget(moment)} className="flex size-11 shrink-0 items-center justify-center rounded-full">
                    <MoreHorizontal className="size-6" />
                  </button>
                )}
                {typeof moment.id === 'number' && !mine && me?.id != null && (
                  <button type="button" aria-label="Report this moment" onClick={() => setReportTarget(moment)} className="flex size-11 shrink-0 items-center justify-center rounded-full">
                    <Flag className="size-5" />
                  </button>
                )}
              </div>

              {/* Like / comment / share on the right edge, away from the middle of the photo. */}
              <div className={`absolute bottom-[120px] right-1.5 z-10 flex flex-col items-center gap-2 transition-opacity duration-200 ${chromeHidden ? 'pointer-events-none opacity-0' : ''}`}>
                <LikeButton pactId={pactId} count={likeCount} liked={liked} variant="rail" />
                <button type="button" onClick={onComment} aria-label={`Comments, ${commentCount}`} className="flex min-h-[52px] w-12 flex-col items-center justify-center gap-0.5 text-[12px] font-bold" style={SHADOW}>
                  <MessageCircle className="size-[26px]" strokeWidth={2} />
                  {commentCount > 0 && commentCount}
                </button>
                <button type="button" onClick={() => void share()} aria-label="Share this pact" className="flex min-h-[52px] w-12 items-center justify-center" style={SHADOW}>
                  <Send className="size-[25px]" strokeWidth={2} />
                </button>
              </div>

              {/* The caption at the bottom: the pact, then what they wrote. Two lines at most each. */}
              <div
                className={`absolute inset-x-0 bottom-0 z-[5] pl-4 pr-16 pt-16 transition-opacity duration-200 ${chromeHidden ? 'pointer-events-none opacity-0' : ''}`}
                style={{ background: SHADE_BOTTOM, paddingBottom: 'max(1rem, env(safe-area-inset-bottom))', textShadow: '0 1px 4px rgba(0,0,0,0.5)' }}
              >
                {moment.gif && <MomentGif name={moment.gif} size={96} className="mb-2" />}
                {title && (
                  pactHref ? (
                    <Link href={pactHref} onClick={openPact} className="flex min-h-8 items-center gap-0.5 text-[13.5px] font-extrabold tracking-[-0.005em] text-white">
                      <span className="line-clamp-1">{title}</span>
                      <ChevronRight className="size-4 shrink-0" strokeWidth={2.8} aria-hidden="true" />
                    </Link>
                  ) : (
                    <p className="line-clamp-1 text-[13.5px] font-extrabold tracking-[-0.005em]">{title}</p>
                  )
                )}
                {moment.description && <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-white/90">{moment.description}</p>}
                {moments.length > 1 && (
                  <p className="mt-1 text-[12px] font-semibold tabular-nums" style={{ color: SOFT }}>
                    {i + 1} of {moments.length} · swipe up for more
                  </p>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {reportTarget && typeof reportTarget.id === 'number' && (
        <ReportMomentSheet pactId={pactId} proofId={reportTarget.id} onClose={() => setReportTarget(null)} />
      )}
      <Sheet open={menuTarget != null} onClose={() => setMenuTarget(null)} label="Your moment" layer="top">
        <SheetTitle sub={menuTarget?.day != null ? slot(menuTarget.day, per) : undefined}>Your moment</SheetTitle>
        <SheetGroup>
          <SettingsButton
            icon={<Pencil />}
            title={menuTarget?.description ? 'Edit the note' : 'Add a note'}
            arrow
            onClick={() => {
              if (menuTarget) setEditTarget({ proofId: Number(menuTarget.id), note: menuTarget.description ?? '', gif: menuTarget.gif ?? null, day: menuTarget.day })
              setMenuTarget(null)
            }}
          />
          <SettingsButton icon={<Trash2 />} title="Delete this moment" danger onClick={() => { setDeleteTarget(menuTarget); setMenuTarget(null) }} />
        </SheetGroup>
      </Sheet>
      {editTarget && <EditNoteSheet pactId={pactId} target={editTarget} per={per} layer="top" onClose={() => setEditTarget(null)} />}
      <DeleteMomentSheet
        open={deleteTarget != null}
        day={deleteTarget?.day ?? null}
        per={per}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          const target = deleteTarget
          if (!target || typeof target.id !== 'number') return
          const ok = await removeMoment({ pactId, proofId: target.id })
          setDeleteTarget(null)
          if (ok) {
            toast.success('Moment deleted')
            if (moments.length <= 1) close()
          }
        }}
      />
    </div>
  )
}
