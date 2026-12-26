'use client'

/**
 * The pact recap as a story (claude/circlepact-storytelling-journey-plan.md, Phase 3).
 * Plays the beats from src/lib/storyBeats.ts on a canvas: tap right for next, left for
 * back, hold to pause. At the end: watch again, save as a video, share.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Share2, Video, X } from 'lucide-react'
import toast from 'react-hot-toast'
import BodyPortal from '@/components/BodyPortal'
import { useBackToClose } from '@/hooks/useBackToClose'
import { beatMs, buildBeats, type StoryInput } from '@/lib/storyBeats'
import { beatAt, canvasFamily, drawFrame, loadAssets, syncVideos, timelineMs, type Assets, type Timed } from '@/lib/storyRender'
import StoryVideoSheet from '@/components/story/StoryVideoSheet'

export default function PactStoryPlayer({
  open,
  onClose,
  input,
  link,
  canSave,
  privatePact,
}: {
  open: boolean
  onClose: () => void
  input: StoryInput
  link: string
  /** The creator can save their story as a video. */
  canSave: boolean
  /** Just me or circle pacts: the video starts without notes. */
  privatePact: boolean
}) {
  useBackToClose(open, onClose)
  const timeline: Timed[] = useMemo(() => buildBeats(input).map((beat) => ({ beat, ms: beatMs(beat) })), [input])
  const total = timelineMs(timeline)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [assets, setAssets] = useState<Assets | null>(null)
  const [paused, setPaused] = useState(false)
  const [ended, setEnded] = useState(false)
  const [videoOpen, setVideoOpen] = useState(false)
  const clock = useRef({ t: 0, last: 0 })
  const held = useRef<{ timer: number | null; held: boolean }>({ timer: null, held: false })

  useEffect(() => {
    if (!open) return
    let alive = true
    setAssets(null)
    setEnded(false)
    setPaused(false)
    clock.current = { t: 0, last: 0 }
    void loadAssets(timeline.map((t) => t.beat)).then((a) => alive && setAssets(a))
    return () => {
      alive = false
    }
  }, [open, timeline])

  // Pause the story while the video sheet is up.
  const running = open && Boolean(assets) && !paused && !ended && !videoOpen

  useEffect(() => {
    const canvas = canvasRef.current
    if (!open || !assets || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const family = canvasFamily()
    let frame = 0
    clock.current.last = performance.now()
    const loop = (now: number) => {
      if (running) clock.current.t += now - clock.current.last
      clock.current.last = now
      const t = Math.min(clock.current.t, total - 1)
      const index = drawFrame(ctx, family, timeline, t, assets)
      syncVideos(timeline, index, assets, running)
      if (running && clock.current.t >= total) {
        setEnded(true)
        return
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      syncVideos(timeline, -1, assets, false)
    }
  }, [open, assets, running, timeline, total])

  if (!open) return null

  const jump = (delta: number) => {
    const { index, p } = beatAt(timeline, clock.current.t)
    // Back from late in a beat restarts it; from its start goes to the one before.
    const target = delta < 0 && p > 0.25 ? index : Math.max(0, Math.min(timeline.length, index + delta))
    if (target >= timeline.length) {
      clock.current.t = total
      setEnded(true)
      return
    }
    clock.current.t = timeline.slice(0, target).reduce((s, b) => s + b.ms, 0)
    setEnded(false)
  }

  const onDown = () => {
    held.current.held = false
    held.current.timer = window.setTimeout(() => {
      held.current.held = true
      setPaused(true)
    }, 220)
  }
  const onUp = (event: React.PointerEvent) => {
    if (held.current.timer) window.clearTimeout(held.current.timer)
    if (held.current.held) {
      setPaused(false)
      return
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    jump(event.clientX - rect.left < rect.width / 3 ? -1 : 1)
  }

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: input.title, text: `${input.name}’s story: ${input.title}`, url: link })
      } catch {
        // Closed the sheet.
      }
      return
    }
    try {
      await navigator.clipboard?.writeText(link)
      toast.success('Link copied')
    } catch {
      toast.error("Couldn't copy the link")
    }
  }

  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0B0C10]" role="dialog" aria-label={`${input.title}: the story`}>
        <div className="relative h-full max-h-[100dvh] w-full max-w-[calc(100dvh*9/16)]" style={{ aspectRatio: '9 / 16' }}>
          <canvas
            ref={canvasRef}
            width={720}
            height={1280}
            className="size-full touch-none select-none"
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={() => setPaused(false)}
            onContextMenu={(e) => e.preventDefault()}
          />
          {!assets && (
            <div className="absolute inset-0 flex items-center justify-center bg-[var(--navy)] text-[13.5px] font-extrabold text-white">Getting your story ready…</div>
          )}
          <button type="button" onClick={onClose} aria-label="Close the story" className="absolute right-3 top-6 z-10 flex size-10 items-center justify-center rounded-full bg-black/40 text-white">
            <X className="size-5" />
          </button>
          {assets && !ended && (
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              aria-label={paused ? 'Play' : 'Pause'}
              className="absolute right-[60px] top-6 z-10 flex size-10 items-center justify-center rounded-full bg-black/40 text-white"
            >
              {paused ? <Play className="ml-0.5 size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
            </button>
          )}
          {ended && (
            <div className="absolute inset-x-0 bottom-0 z-10 space-y-2.5 bg-gradient-to-t from-black/80 to-transparent px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-16">
              {canSave && (
                <button
                  type="button"
                  onClick={() => setVideoOpen(true)}
                  className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[16px] bg-[var(--dare)] text-[14.5px] font-extrabold text-[var(--ink)]"
                  style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }}
                >
                  <Video className="size-5" aria-hidden="true" />
                  Save as video
                </button>
              )}
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    clock.current.t = 0
                    setEnded(false)
                  }}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-white text-[13.5px] font-extrabold text-[var(--ink)]"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Watch again
                </button>
                <button type="button" onClick={() => void shareLink()} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-white/15 text-[13.5px] font-extrabold text-white">
                  <Share2 className="size-4" aria-hidden="true" />
                  Share link
                </button>
              </div>
            </div>
          )}
        </div>
        {canSave && (
          <StoryVideoSheet open={videoOpen} onClose={() => setVideoOpen(false)} input={input} link={link} privatePact={privatePact} />
        )}
      </div>
    </BodyPortal>
  )
}
