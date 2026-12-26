'use client'

import { lockScroll } from '@/lib/scrollLock'
import MomentGif from '@/components/MomentGif'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Eye, Flag, Send, Trash2, VolumeX, X } from 'lucide-react'
import toast from 'react-hot-toast'
import DeleteMomentSheet from './DeleteMomentSheet'
import ReportMomentSheet from './ReportMomentSheet'
import { reactToStory, replyToStory, STORY_REACTIONS } from '@/lib/api/stories'
import { useAuthStore } from '@/store/auth'
import { useDeleteMoment, useMarkStorySeen, useStoryViewers } from '@/hooks/useStories'
import { useFollowState, useRequestFollow } from '@/hooks/useFollows'
import { useBackToClose } from '@/hooks/useBackToClose'
import { isPhotoStory, monogram, postedAgo, STORIES_COMING_SOON, type PactStory } from '@/lib/stories'
import { cleanTitle } from '@/lib/titleCase'
import { HIDE_AT_MOST_FULL, useFit } from '@/components/media/fit'
import { RingFace } from './StoryRing'
import { countsWeeks, slot } from '@/lib/pactWhen'

interface StoryViewerProps {
  open: boolean
  onClose: () => void
  stories: PactStory[]
  startIndex?: number
  circleId?: number | null
  circleName?: string | null
  isLoading?: boolean
  unavailable?: boolean
}

/** How long a photo stays before the next one (the owner's pick, 25 Dec 2026). Videos play to their end. */
const PHOTO_MS = 20_000
/** A photo or video that won't load moves on sooner. */
const BROKEN_MS = 4_000
const HOLD_MS = 220
/** Everything drawn over the moment fades out while a finger holds it, like Instagram. */
const OVER = 'transition-opacity duration-200 group-data-[held=true]:pointer-events-none group-data-[held=true]:opacity-0'
const SEEN_AFTER_SECONDS = 1

export default function StoryViewer({ open, onClose, stories, startIndex = 0, circleId, circleName, isLoading, unavailable }: StoryViewerProps) {
  const [index, setIndex] = useState(startIndex)
  // `held`: a finger is on it. `paused`: the Pause button for keyboards and screen readers.
  const [held, setHeld] = useState(false)
  const [paused, setPaused] = useState(false)
  const [broken, setBroken] = useState(false)
  const [viewersOpen, setViewersOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [reporting, setReporting] = useState(false)
  const { remove: removeMoment, deleting } = useDeleteMoment()
  const [composing, setComposing] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [sentToChat, setSentToChat] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const [sendError, setSendError] = useState(false)
  // The moment that has loaded (its timer starts then). It fills the screen; one that filling would
  // cut is shown whole over a blurred copy of itself (media/fit.ts).
  const [loaded, setLoaded] = useState<{ id: number } | null>(null)
  const { frameRef, onShape, whole } = useFit(HIDE_AT_MOST_FULL)
  // The video a phone would only start without sound (iPhones do, when no tap started it).
  const [silentId, setSilentId] = useState<number | null>(null)
  const { user } = useAuthStore()
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)
  const holdTimer = useRef<number | null>(null)
  const heldRef = useRef(false)
  // Time this moment has been on screen, for its progress bar and "seen".
  const elapsed = useRef(0)
  const movedOn = useRef(false)
  const barsRef = useRef<HTMLDivElement>(null)
  const markSeen = useMarkStorySeen()
  useBackToClose(open, onClose)

  useEffect(() => {
    if (open) setIndex(Math.min(startIndex, Math.max(0, stories.length - 1)))
  }, [open, startIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  const story = stories[index]
  const storyId = story?.id
  const photo = !!story && isPhotoStory(story)

  // Before paint, so a new moment never flashes the last one's full bar.
  useLayoutEffect(() => {
    elapsed.current = 0
    movedOn.current = false
    barsRef.current?.style.setProperty('--done', '0')
  }, [open, storyId])

  useEffect(() => {
    setBroken(false)
    setHeld(false)
    setPaused(false)
    setViewersOpen(false)
    setComposing(false)
    setReplyText('')
    setSent(null)
    setSendError(false)
  }, [open, storyId])

  const ready = loaded != null && loaded.id === storyId
  const fitWhole = ready && whole
  const running = open && !held && !paused && !viewersOpen && !composing && !confirmDelete && !reporting && !deleting
  const isOwn = !!story && user?.id != null && story.user_id === user.id
  // Follow next to their name, like Instagram: shown until you follow them.
  const followUserId = open && story && !isOwn ? story.user_id : undefined
  const followState = useFollowState(followUserId)
  const requestFollow = useRequestFollow(followUserId)
  const outgoing = (followState.data?.data as any)?.outgoing_status as string | null | undefined
  const [followTapped, setFollowTapped] = useState<number | null>(null)
  const showFollow = followUserId != null && followState.isFetched && outgoing !== 'accepted'
  const followRequested = outgoing === 'pending' || followTapped === followUserId
  const viewersQuery = useStoryViewers(story?.id ?? null, open && isOwn)
  const viewers = viewersQuery.data?.viewers ?? []
  const replies = viewersQuery.data?.replies ?? []

  const reportIfWatched = useCallback(() => {
    if (!story || broken) return
    if (photo) {
      if (elapsed.current >= SEEN_AFTER_SECONDS * 1000) markSeen(story.id)
      return
    }
    const video = videoRef.current
    if (video && video.currentTime >= SEEN_AFTER_SECONDS) markSeen(story.id)
  }, [markSeen, story, photo, broken])

  const close = useCallback(() => {
    reportIfWatched()
    onClose()
  }, [onClose, reportIfWatched])

  // Leaving for another page: close first (which also removes the history entry the
  // overlay added) and push the page once that back step has landed. Pushing at the
  // same time as the back step would cancel the navigation.
  const goTo = (href: string) => (event: React.MouseEvent) => {
    event.preventDefault()
    let done = false
    const finish = () => {
      if (done) return
      done = true
      window.removeEventListener('popstate', finish)
      router.push(href)
    }
    window.addEventListener('popstate', finish)
    window.setTimeout(finish, 700)
    close()
  }

  const go = useCallback(
    (delta: number) => {
      reportIfWatched()
      const next = index + delta
      if (next < 0) {
        elapsed.current = 0
        if (videoRef.current) videoRef.current.currentTime = 0
        return
      }
      if (next >= stories.length) {
        onClose()
        return
      }
      setIndex(next)
    },
    [index, onClose, reportIfWatched, stories.length],
  )

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      if (event.key === 'ArrowRight') go(1)
      if (event.key === 'ArrowLeft') go(-1)
    }
    const unlock = lockScroll()
    window.addEventListener('keydown', onKey)
    return () => {
      unlock()
      window.removeEventListener('keydown', onKey)
    }
  }, [open, close, go])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (!running) {
      video.pause()
      return
    }
    video.play().catch((error: unknown) => {
      if ((error as DOMException)?.name !== 'NotAllowedError' || videoRef.current !== video) return
      video.muted = true
      setSilentId(storyId ?? null)
      void video.play().catch(() => {})
    })
  }, [running, storyId])

  // The bar fills, then the next moment opens; after the last one the viewer closes. The clock
  // waits while a photo loads and while anything has it paused. It writes to the bar directly, so
  // the viewer isn't redrawn on every frame.
  useEffect(() => {
    if (!running || storyId == null) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      // Capped: no frames come while the app is in the background, and that time doesn't count.
      const step = Math.min(now - last, 250)
      last = now
      let done = 0
      if (photo || broken) {
        if (ready || broken) elapsed.current += step
        done = elapsed.current / (broken ? BROKEN_MS : PHOTO_MS)
        if (photo && !broken && elapsed.current >= SEEN_AFTER_SECONDS * 1000) markSeen(storyId)
      } else {
        const video = videoRef.current
        const total = video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration : story?.duration_seconds || 0
        if (video && total > 0) done = video.currentTime / total
      }
      barsRef.current?.style.setProperty('--done', String(Math.min(1, done)))
      if ((photo || broken) && done >= 1) {
        if (!movedOn.current) {
          movedOn.current = true
          go(1)
        }
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, storyId, photo, broken, ready, go, markSeen, story?.duration_seconds])

  // Fetch the next photo early, so its turn doesn't start with a black screen.
  const upNext = open && ready ? stories[index + 1] : undefined
  const upNextUrl = upNext && isPhotoStory(upNext) ? upNext.video_url : null
  useEffect(() => {
    if (upNextUrl) new window.Image().src = upNextUrl
  }, [upNextUrl])

  const sendReaction = async (emoji: string) => {
    if (!story) return
    setSendError(false)
    setSent(emoji)
    try {
      await reactToStory(story.id, emoji)
    } catch {
      setSent(null)
      setSendError(true)
    }
  }

  const sendReply = async () => {
    const text = replyText.trim()
    if (!story || !text) return
    setSendError(false)
    try {
      const result = await replyToStory(story.id, text)
      setReplyText('')
      setSentToChat(result.in_chat)
      setSent('✓')
      setComposing(false)
    } catch {
      setSendError(true)
    }
  }

  if (!open) return null

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // The release counts wherever the finger or mouse ends up, or the moment would stay paused.
    event.currentTarget.setPointerCapture?.(event.pointerId)
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    heldRef.current = false
    holdTimer.current = window.setTimeout(() => {
      heldRef.current = true
      setHeld(true)
    }, HOLD_MS)
  }

  const onPointerCancel = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    heldRef.current = false
    setHeld(false)
  }

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    if (heldRef.current) {
      heldRef.current = false
      setHeld(false)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    go(event.clientX - rect.left < rect.width / 3 ? -1 : 1)
  }

  const emptyText = unavailable ? `${STORIES_COMING_SOON}.` : isLoading ? 'Loading moments…' : 'No moments yet today.'

  return (
    <div role="dialog" aria-modal="true" aria-label="Moments" data-held={held} className="group fixed inset-0 z-[90] flex flex-col bg-black text-[var(--paper)]">
      {/* The moment fills the whole screen, edge to edge; the top bar and the reply bar float over it. */}
      {story ? (
        <div
          ref={frameRef}
          className="absolute inset-0 touch-none select-none overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onContextMenu={(event) => event.preventDefault()}
        >
          {broken ? (
            <p className="flex h-full items-center justify-center px-8 text-center text-[13.5px]">This {photo ? 'photo' : 'video'} couldn&apos;t load. Tap to go on.</p>
          ) : photo ? (
            <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {fitWhole && <img src={story.video_url} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-2xl" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={story.id}
              src={story.video_url}
              alt={`${story.name || 'Member'}'s moment`}
              draggable={false}
              className={`relative h-full w-full ${fitWhole ? 'object-contain' : 'object-cover'}`}
              onLoad={(event) => {
                onShape(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)
                setLoaded({ id: story.id })
              }}
              onError={() => setBroken(true)}
            />
            </>
          ) : (
            <video
              key={story.id}
              ref={videoRef}
              src={story.video_url}
              autoPlay
              playsInline
              className={`h-full w-full ${fitWhole ? 'object-contain' : 'object-cover'}`}
              onLoadedMetadata={(event) => {
                onShape(event.currentTarget.videoWidth, event.currentTarget.videoHeight)
                setLoaded({ id: story.id })
              }}
              onEnded={() => {
                markSeen(story.id)
                go(1)
              }}
              onError={() => setBroken(true)}
            />
          )}
          {/* Shade top and bottom so the white text over the photo stays readable. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/55 to-transparent" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/65 to-transparent" aria-hidden="true" />
          {story.gif && <MomentGif name={story.gif} size={104} lazy={false} className="pointer-events-none absolute bottom-[26%] right-4" />}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center px-8 text-center text-[13.5px]">{emptyText}</div>
      )}

      <div ref={barsRef} className={`relative z-10 flex gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] ${OVER}`} aria-hidden="true">
        {stories.map((s, i) => (
          <span key={s.id} className="h-[2.5px] flex-1 overflow-hidden rounded-full" style={{ background: 'rgba(255,255,255,0.35)' }}>
            <span className="block h-full rounded-full bg-white !transition-none" style={{ transform: i < index ? 'none' : i === index ? 'translateX(calc((var(--done, 0) - 1) * 100%))' : 'translateX(-100%)' }} />
          </span>
        ))}
      </div>

      <div className={`relative z-10 flex items-center justify-between gap-2 py-2 pl-3 pr-1 ${OVER}`} style={{ textShadow: '0 1px 3px rgba(0,0,0,0.45)' }}>
        {/* Their photo and name are one link to their profile. */}
        {story && story.username && !isOwn ? (
          <div className="flex min-w-0 items-center gap-2">
            <Link href={`/profile/${encodeURIComponent(story.username)}`} onClick={goTo(`/profile/${encodeURIComponent(story.username)}`)} className="flex min-w-0 items-center gap-2.5">
              <RingFace name={story.name} imageUrl={story.avatar_url} size={32} />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-bold text-white">{story.name || 'Member'}</span>
                {postedAgo(story.created_at) && <span className="block text-[12px] text-white/80">{postedAgo(story.created_at)}</span>}
              </span>
            </Link>
            {showFollow && (
              <button
                type="button"
                disabled={followRequested || requestFollow.isPending}
                onClick={() => {
                  if (followUserId == null) return
                  setFollowTapped(followUserId)
                  requestFollow.mutate(followUserId, { onError: () => setFollowTapped(null) })
                }}
                className="flex h-8 shrink-0 items-center rounded-lg border border-white/80 px-3 text-[12.5px] font-bold text-white transition active:scale-95 disabled:border-white/40 disabled:text-white/70"
                style={{ textShadow: 'none' }}
              >
                {followRequested ? 'Requested' : 'Follow'}
              </button>
            )}
          </div>
        ) : story ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <RingFace name={story.name} imageUrl={story.avatar_url} size={32} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-bold text-white">{story.name || 'Member'}</span>
              {postedAgo(story.created_at) && <span className="block text-[12px] text-white/80">{postedAgo(story.created_at)}</span>}
            </span>
          </div>
        ) : (
          <span />
        )}
        <div className="flex min-w-0 shrink-0 items-center">
          {/* Fingers hold the moment to pause it; this is the way for keyboards and screen readers. */}
          {story && (
            <button
              type="button"
              onClick={() => setPaused((was) => !was)}
              className="sr-only focus-visible:not-sr-only focus-visible:mr-1 focus-visible:flex focus-visible:h-9 focus-visible:items-center focus-visible:rounded-full focus-visible:bg-white focus-visible:px-3 focus-visible:text-[12.5px] focus-visible:font-bold focus-visible:text-[#20232B]"
            >
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
          {circleId != null && circleName && (
            <Link href={`/circles/${circleId}`} onClick={goTo(`/circles/${circleId}`)} className="mr-1 flex h-9 max-w-[120px] items-center gap-1.5 rounded-full px-1.5 text-[12px] font-semibold text-white" aria-label={`Open ${circleName}`}>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full text-[8px] font-bold" style={{ border: '0.5px solid #fff' }} aria-hidden="true">
                {monogram(circleName)}
              </span>
              <span className="truncate">{circleName}</span>
            </Link>
          )}
          {story && !isOwn && story.pact_id != null && story.proof_id != null && (
            // Small, like Instagram's: the moment is what you look at.
            <button type="button" onClick={() => setReporting(true)} aria-label="Report this moment" className="flex size-10 items-center justify-center rounded-full text-white/85">
              <Flag className="size-4" strokeWidth={2.2} />
            </button>
          )}
          <button type="button" onClick={close} aria-label="Close moments" className="flex size-10 shrink-0 items-center justify-center rounded-full text-white">
            <X className="size-6" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {story && silentId === story.id && !broken && (
        <div className={`relative z-10 px-3 ${OVER}`}>
          <button
            type="button"
            onClick={() => {
              const video = videoRef.current
              if (video) {
                video.muted = false
                void video.play().catch(() => {})
              }
              setSilentId(null)
            }}
            className="flex h-10 items-center gap-1.5 rounded-full bg-black/55 px-3.5 text-[12.5px] font-bold text-white"
          >
            <VolumeX className="size-4" strokeWidth={2.4} aria-hidden="true" />
            Tap for sound
          </button>
        </div>
      )}

      {/* Fills the middle so the reply bar sits at the bottom. */}
      <div className="flex-1" aria-hidden="true" />

      {/* Which pact it's from, on your own moments and other people's: a small glass tag that opens
          the pact. The link is 44px tall so it's easy to tap; only the tag inside it is drawn. */}
      {story && story.pact_id != null && story.pact_title && (
        <div className={`relative z-10 flex px-4 ${OVER}`}>
          <Link
            href={`/pacts/${story.pact_id}`}
            onClick={goTo(`/pacts/${story.pact_id}`)}
            aria-label={`Open the pact ${cleanTitle(story.pact_title)}`}
            className="group/tag flex min-h-[44px] min-w-0 max-w-[86%] items-center"
          >
            <span className="flex h-[26px] min-w-0 items-center gap-1.5 rounded-full border border-white/20 bg-black/30 pl-2.5 pr-1.5 text-[12px] font-semibold text-white/95 backdrop-blur-md transition group-active/tag:scale-[0.97]">
              <span className="size-1.5 shrink-0 rounded-full bg-[#6E97FF]" aria-hidden="true" />
              <span className="truncate">{cleanTitle(story.pact_title)}</span>
              {story.day_number != null && <span className="shrink-0 font-medium text-white/75">{slot(story.day_number, countsWeeks(story))}</span>}
              <ChevronRight className="-ml-1 size-3.5 shrink-0 text-white/70" strokeWidth={2.4} aria-hidden="true" />
            </span>
          </Link>
        </div>
      )}

      {story && !isOwn && story.kind === 'wrapped' && (
        <div className={`relative z-10 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 ${OVER}`}>
          <Link href="/wrapped" onClick={goTo('/wrapped')} className="flex h-12 items-center justify-center rounded-full bg-[#FFE08A] text-[13.5px] font-extrabold text-[#20232B]">
            See your own {story.year ?? 'year'}
          </Link>
        </div>
      )}

      {story && !isOwn && story.kind !== 'wrapped' && (
        <div className={`relative z-10 flex flex-col gap-2 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 ${OVER}`}>
          {sendError && <div className="text-[12px]" style={{ color: '#F6B8B8' }}>Could not send. Try again.</div>}
          <div className="flex items-center gap-2">
            <input
              value={replyText}
              onChange={(event) => {
                setReplyText(event.target.value)
                // A second reply is typed without leaving the box, so focus alone wouldn't pause it.
                setComposing(true)
              }}
              onFocus={() => setComposing(true)}
              onBlur={() => !replyText && setComposing(false)}
              onKeyDown={(event) => {
                event.stopPropagation()
                if (event.key === 'Enter') void sendReply()
              }}
              maxLength={300}
              placeholder={`Reply to ${(story.name || 'them').split(' ')[0]}…`}
              aria-label="Reply to this moment"
              className="h-11 min-w-0 flex-1 rounded-full border px-4 text-[16px] outline-none placeholder:text-white/60"
              style={{ background: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.3)', color: '#fff' }}
            />
            {replyText.trim() ? (
              <button type="button" onClick={() => void sendReply()} aria-label="Send reply" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-white">
                <Send className="size-5" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex shrink-0 items-center">
                {STORY_REACTIONS.slice(0, 4).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void sendReaction(emoji)}
                    aria-label={`React ${emoji}`}
                    className={`flex size-11 items-center justify-center rounded-full text-[19px] transition active:scale-90 ${sent === emoji ? 'bg-white/20' : ''}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
          {sent === '✓' ? (
            <div className="text-[12px]" style={{ color: 'rgba(255,255,255,0.75)' }}>
              {sentToChat ? 'Sent to the pact chat' : `Reply sent. Only ${(story.name || 'they').split(' ')[0]} sees it.`}
            </div>
          ) : sent ? (
            <div className="text-[12px]" style={{ color: 'rgba(255,255,255,0.75)' }}>
              {sent} sent to {(story.name || 'them').split(' ')[0]}.
            </div>
          ) : (
            story.pact_visibility === 'public' && (
              <div className="text-[12px]" style={{ color: 'rgba(255,255,255,0.75)' }}>
                Only {(story.name || 'they').split(' ')[0]} sees your reply.
              </div>
            )
          )}
        </div>
      )}

      {isOwn && (
        <div className={`relative z-10 flex items-center pr-2 ${OVER}`}>
        <button
          type="button"
          onClick={() => setViewersOpen(true)}
          aria-label={`${viewers.length} ${viewers.length === 1 ? 'view' : 'views'}. See who viewed`}
          className="flex min-h-[56px] items-center gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 text-left"
        >
          <Eye className="h-5 w-5" aria-hidden="true" />
          <span className="text-[13px] font-semibold">
            {viewersQuery.isLoading ? 'Views' : viewers.length === 0 ? 'No views yet' : `${viewers.length} ${viewers.length === 1 ? 'view' : 'views'}`}
          </span>
          {viewers.length > 0 && (
            <span className="ml-1 flex -space-x-2">
              {viewers.slice(0, 4).map((v) => (
                <span key={v.user_id} className="rounded-full" style={{ boxShadow: '0 0 0 2px var(--ink)' }}>
                  <RingFace name={v.name} imageUrl={v.avatar_url} size={26} />
                </span>
              ))}
            </span>
          )}
        </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete this moment"
            className="ml-auto flex size-12 items-center justify-center rounded-full pb-[max(0rem,env(safe-area-inset-bottom))]"
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      {reporting && story?.pact_id != null && story.proof_id != null && (
        <ReportMomentSheet pactId={story.pact_id} proofId={story.proof_id} onClose={() => setReporting(false)} />
      )}
      <DeleteMomentSheet
        open={confirmDelete && !!story}
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!story || (story.pact_id == null && story.kind !== 'wrapped')) return
          const ok = await removeMoment({ pactId: story.pact_id ?? 0, storyId: story.id })
          setConfirmDelete(false)
          if (ok) {
            toast.success('Moment deleted')
            onClose()
          }
        }}
      />

      {viewersOpen && (
        <div className="fixed inset-0 z-[95] flex items-end" role="dialog" aria-modal="true" aria-label="Viewers">
          <button type="button" aria-label="Close viewers" className="absolute inset-0 bg-black/50" onClick={() => setViewersOpen(false)} />
          <div className="relative mx-auto flex max-h-[65vh] w-full max-w-md flex-col rounded-t-[16px] bg-[var(--paper)] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-[var(--ink)]">
            <div className="flex items-center justify-between pb-2">
              <h3 className="text-[15px] font-bold tracking-[-0.005em]">Viewed by {viewers.length}</h3>
              <button type="button" onClick={() => setViewersOpen(false)} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
            {viewers.length === 0 ? (
              <div className="py-6 text-[13px] text-[var(--muted)]">Nobody has watched this yet. People in your circle will show up here.</div>
            ) : (
              <ul className="flex flex-col overflow-y-auto">
                {viewers.map((v) => (
                  <li key={v.user_id} className="flex min-h-[56px] items-center gap-3 border-b border-[var(--hairline)] last:border-b-0">
                    {/* A viewer opens their profile, like every other list of people. */}
                    {v.username ? (
                      <Link href={`/profile/${encodeURIComponent(v.username)}`} onClick={goTo(`/profile/${encodeURIComponent(v.username)}`)} className="flex min-w-0 flex-1 items-center gap-3">
                        <RingFace name={v.name} imageUrl={v.avatar_url} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-semibold">{v.name || v.username}</div>
                          <div className="truncate text-[12.5px] text-[var(--muted)]">@{v.username}</div>
                        </div>
                      </Link>
                    ) : (
                      <>
                        <RingFace name={v.name} imageUrl={v.avatar_url} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-semibold">{v.name || 'Member'}</div>
                        </div>
                      </>
                    )}
                    {v.reaction && <span className="shrink-0 text-[17px]" aria-label={`Reacted ${v.reaction}`}>{v.reaction}</span>}
                    <span className="shrink-0 text-[12px] text-[var(--muted)]">{postedAgo(v.viewed_at) || ''}</span>
                  </li>
                ))}
              </ul>
            )}
            {replies.length > 0 && (
              <div className="mt-3 flex flex-col gap-2 border-t border-[var(--hairline)] pt-3">
                <h4 className="text-[12.5px] font-bold text-[var(--muted)]">Replies</h4>
                {replies.map((r) => (
                  <div key={r.id} className="flex items-start gap-2.5">
                    <RingFace name={r.name} imageUrl={r.avatar_url} size={28} />
                    <div className="min-w-0 flex-1 text-[13px]">
                      <span className="font-semibold">{(r.name || 'Member').split(' ')[0]}</span>{' '}
                      <span>{r.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
