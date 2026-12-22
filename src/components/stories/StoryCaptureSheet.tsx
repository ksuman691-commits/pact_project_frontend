'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Check, Circle, ImageIcon as Images, RefreshCw, RotateCcw, Square, Video, X } from 'lucide-react'
import LogoMark from '@/components/LogoMark'
import { FEELINGS } from '@/lib/pactStory'
import { cleanTitle } from '@/lib/titleCase'
import { CAMERA_FILTERS } from '@/lib/cameraFilters'
import { useCameraPipeline } from '@/lib/camera/useCameraPipeline'
import CameraEffectsBar from '@/components/stories/CameraEffectsBar'
import TrimSheet from '@/components/stories/TrimSheet'
import { allowCameraSteps, cameraAllowed, cameraBlock, hasPhoneCamera, openCameraStream, type CameraBlock } from '@/lib/camera/openCamera'
import { canTrimVideo, TRIM_MAX_BYTES, TRIM_MAX_SECONDS } from '@/lib/camera/trimVideo'
import type { FaceEffectId } from '@/lib/camera/faceEffects'
import { useAuthStore } from '@/store/auth'
import { useUserStats } from '@/hooks/useUserQueries'
import { usePactStoriesToday, usePostStory } from '@/hooks/useStories'
import AskCirclePanel from './AskCirclePanel'
import {
  isImageFile,
  preparePhoto,
  isDurationAllowed,
  readVideoDuration,
  resolveVideoType,
  STORIES_COMING_SOON,
  STORY_LIMITS_TEXT,
  STORY_MAX_BYTES,
  STORY_MAX_SECONDS,
} from '@/lib/stories'
import { useBackToClose } from '@/hooks/useBackToClose'

interface Clip {
  blob: Blob
  contentType: string
  /** Seconds for a video; 0 for a photo. */
  duration: number
  url: string
}

type Mode = 'photo' | 'video'
const MODE_KEY = 'cp-camera-mode'

function isPhotoClip(clip: { contentType: string }) {
  return clip.contentType.startsWith('image/')
}

interface StoryCaptureSheetProps {
  isOpen: boolean
  onClose: () => void
  pactId: number
  pactTitle?: string
  canJoin?: boolean
  onJoin?: () => Promise<boolean>
  /** Lets a page show the sheet in a fixed state for review screenshots. */
  initialClip?: Clip | null
  /**
   * Capture without posting: the preview's main button hands the clip back
   * (used by new pact, where the pact doesn't exist until the end).
   * A photo comes back with an image/* contentType and a duration of 0.
   */
  onCaptured?: (clip: { blob: Blob; contentType: string; duration: number; note?: string; feeling?: number | null; metricValue?: number | null }) => void
  /** Open straight on the live camera instead of the start screen. */
  autoStart?: boolean
  /** Shows "Skip, Start Without Day 1" under the shutter (new pact: Day 1 is optional). */
  onSkip?: () => void
  /**
   * Take it live, no library: hides both "choose from library" buttons.
   * Dare proof uses this so it is shot in the moment, like pact proof.
   */
  liveOnly?: boolean
  /** Fix the camera to photo or video and hide the switch (a dare asks for one kind). */
  lockMode?: Mode
  /** Replaces the pact blurb on the start screen. */
  introText?: string
  /** The day note's placeholder, by where the pact is ("Why are you starting?"). Shows the note box when set. */
  notePrompt?: string | null
  /** The pact's unit ("km", "pages") when its title has one: shows a number box. */
  metricUnit?: string | null
}

type Step = 'idle' | 'live' | 'preview'

const RECORDER_TYPES = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']
const VIDEO_BITS_PER_SECOND = 2_500_000
const AUDIO_BITS_PER_SECOND = 64_000

function formatMb(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function canRecordInPage() {
  return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

export default function StoryCaptureSheet({ isOpen, onClose, pactId, pactTitle: rawTitle, canJoin = false, onJoin, initialClip = null, onCaptured, autoStart = true, onSkip, liveOnly = false, lockMode, introText, notePrompt = null, metricUnit = null }: StoryCaptureSheetProps) {
  useBackToClose(isOpen, onClose)
  const pactTitle = rawTitle ? cleanTitle(rawTitle) : rawTitle
  const [step, setStep] = useState<Step>(initialClip ? 'preview' : 'idle')
  const [clip, setClip] = useState<Clip | null>(initialClip)
  // The one-line day note (saved as the moment's caption).
  const [note, setNote] = useState('')
  const [feeling, setFeeling] = useState<number | null>(null)
  const [metric, setMetric] = useState('')
  const metricValue = metric.trim() ? Number(metric.replace(',', '.')) : null
  const [notice, setNotice] = useState<string | null>(null)
  // Why the in-app camera didn't open, and who refused it when someone did. Kept apart from
  // `notice`, so a problem with a picked file doesn't replace it.
  const [cameraFail, setCameraFail] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<CameraBlock | null>(null)
  // The camera is open without the microphone (blocked, or busy in a call).
  const [silent, setSilent] = useState(false)
  const [checking, setChecking] = useState(false)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  // null until we know; the start screen waits for it so it doesn't flash before the camera.
  const [inPageSupported, setInPageSupported] = useState<boolean | null>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [filterId, setFilterId] = useState('none')
  const [effectId, setEffectId] = useState<FaceEffectId>('none')
  // A picked video over 15 seconds waits here while you choose which 15 to keep.
  const [trimSource, setTrimSource] = useState<{ blob: Blob; duration: number } | null>(null)
  // The look's name flashes over the camera when it changes, like Instagram.
  const [lookToast, setLookToast] = useState<{ name: string; key: number } | null>(null)
  const pickLook = (id: string) => {
    setFilterId(id)
    setLookToast({ name: CAMERA_FILTERS.find((f) => f.id === id)?.name ?? '', key: Date.now() })
  }
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const [mode, setModeState] = useState<Mode>(lockMode ?? 'video')
  const setMode = (next: Mode) => {
    setModeState(next)
    try {
      localStorage.setItem(MODE_KEY, next)
    } catch {
      // Remembering the mode is a nicety.
    }
  }
  const drawFrameRef = useRef<number | null>(null)
  const { user } = useAuthStore()
  const streak = Number(useUserStats(user?.id || 0).data?.data?.current_streak ?? 0)

  const cameraInputRef = useRef<HTMLInputElement>(null)
  // The phone's own camera app: works even when this site may not use the camera.
  const phonePhotoRef = useRef<HTMLInputElement>(null)
  const phoneVideoRef = useRef<HTMLInputElement>(null)
  // Coming back from the phone's camera or library isn't coming back from Settings.
  const pickingRef = useRef(false)
  const pickFrom = (input: React.RefObject<HTMLInputElement | null>) => {
    pickingRef.current = true
    input.current?.click()
  }
  const liveVideoRef = useRef<HTMLVideoElement>(null)
  // Looks and face effects are drawn into one canvas: what's on screen is what gets posted.
  const pipeline = useCameraPipeline({
    videoRef: liveVideoRef,
    active: isOpen && step === 'live',
    look: (CAMERA_FILTERS.find((f) => f.id === filterId) ?? CAMERA_FILTERS[0]).gl,
    lookCss: (CAMERA_FILTERS.find((f) => f.id === filterId) ?? CAMERA_FILTERS[0]).css,
    mirror: facing === 'user',
    effect: effectId,
    streak,
  })
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const startedAtRef = useRef(0)
  const tickRef = useRef<number | null>(null)
  const stopTimerRef = useRef<number | null>(null)

  const today = usePactStoriesToday(pactId, isOpen)
  const { phase, progress, error, retryable, unavailable: postUnavailable, post, reset, proofId } = usePostStory(pactId)
  const comingSoon = !onCaptured && (today.unavailable || postUnavailable)
  const autoStarted = useRef(false)
  // If the camera hasn't come up after a few seconds, offer the gallery and a retry instead of a dead screen.
  const [slowOpen, setSlowOpen] = useState(false)
  const openRef = useRef(isOpen)
  useEffect(() => {
    openRef.current = isOpen
  }, [isOpen])

  useEffect(() => {
    setInPageSupported(canRecordInPage())
    try {
      if (!lockMode && localStorage.getItem(MODE_KEY) === 'photo') setModeState('photo')
    } catch {
      // Private mode: start on video.
    }
  }, [lockMode])

  const stopStream = useCallback(() => {
    if (drawFrameRef.current) cancelAnimationFrame(drawFrameRef.current)
    drawFrameRef.current = null
    if (tickRef.current) window.clearInterval(tickRef.current)
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current)
    tickRef.current = null
    stopTimerRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setRecording(false)
  }, [])

  const replaceClip = useCallback((next: Clip | null) => {
    setClip((previous) => {
      if (previous && previous !== initialClip) URL.revokeObjectURL(previous.url)
      return next
    })
  }, [initialClip])

  const closeSheet = useCallback(() => {
    openRef.current = false
    stopStream()
    replaceClip(null)
    setNotice(null)
    setCameraFail(null)
    setBlocked(null)
    setStep('idle')
    setNote('')
    setFeeling(null)
    setMetric('')
    reset()
    onClose()
  }, [onClose, replaceClip, reset, stopStream])

  useEffect(() => () => stopStream(), [stopStream])

  useEffect(() => {
    if (!isOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [isOpen])

  const acceptPhoto = async (file: Blob & { name?: string }) => {
    setNotice(null)
    setChecking(true)
    const ready = await preparePhoto(file)
    setChecking(false)
    if (!ready) {
      setNotice("That photo couldn't be used. Try another one under 10 MB.")
      return
    }
    // Live-only capture hands the shot straight back; the caller has its own review.
    if (liveOnly && onCaptured) {
      onCaptured({ blob: ready.blob, contentType: ready.contentType, duration: 0 })
      return
    }
    replaceClip({ blob: ready.blob, contentType: ready.contentType, duration: 0, url: URL.createObjectURL(ready.blob) })
    reset()
    setStep('preview')
  }

  const acceptBlob = async (blob: Blob & { name?: string }, knownDuration?: number) => {
    setNotice(null)
    if (isImageFile(blob)) {
      await acceptPhoto(blob)
      return
    }
    const contentType = resolveVideoType(blob)
    if (!contentType) {
      setNotice("That file type isn't supported. Use a photo, or an MP4, WebM or MOV video.")
      return
    }
    if (blob.size > TRIM_MAX_BYTES) {
      setNotice(`That video is ${formatMb(blob.size)}. Pick a shorter one.`)
      return
    }
    setChecking(true)
    const measured = await readVideoDuration(blob)
    setChecking(false)
    const duration = measured ?? knownDuration ?? null
    if (duration == null) {
      setNotice("Couldn't read how long that video is. Try another video or record a new one.")
      return
    }
    if (!isDurationAllowed(duration)) {
      // Longer than 15 seconds: pick which 15 to keep, instead of starting over.
      if (canTrimVideo() && duration <= TRIM_MAX_SECONDS) {
        setTrimSource({ blob, duration })
        return
      }
      setNotice(duration > TRIM_MAX_SECONDS ? 'That video is over 10 minutes. Pick a shorter one.' : 'Moments can be 15 seconds at most')
      return
    }
    if (blob.size > STORY_MAX_BYTES) {
      // A phone's own camera makes big files: the same step that cuts a video also makes it smaller.
      if (canTrimVideo()) {
        setTrimSource({ blob, duration })
        return
      }
      setNotice(`That video is ${formatMb(blob.size)}. The limit is 30 MB.`)
      return
    }
    if (liveOnly && onCaptured) {
      onCaptured({ blob, contentType, duration })
      return
    }
    replaceClip({ blob, contentType, duration, url: URL.createObjectURL(blob) })
    reset()
    setStep('preview')
  }

  const onFilePicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void acceptBlob(file)
  }

  const [streamVersion, setStreamVersion] = useState(0)
  const attachStream = (stream: MediaStream) => {
    streamRef.current = stream
    // The live screen may not be on screen yet; the effect below attaches it once it is.
    setStreamVersion((v) => v + 1)
  }

  useEffect(() => {
    const video = liveVideoRef.current
    const stream = streamRef.current
    if (step !== 'live' || !video || !stream || video.srcObject === stream) return
    video.srcObject = stream
    void video.play().catch(() => {})
  }, [step, streamVersion])

  // Back camera first. `ideal` (not `exact`) so devices without one, like a laptop, still open.
  const requestStream = (mode: 'environment' | 'user') =>
    openCameraStream({ facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } })

  const openLiveCamera = async () => {
    setNotice(null)
    setCameraFail(null)
    setBlocked(null)
    try {
      const { stream, silent: noSound } = await requestStream('environment')
      // Closed while the camera was starting: switch it straight back off.
      if (!openRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const actual = stream.getVideoTracks()[0]?.getSettings().facingMode
      setFacing(actual === 'user' ? 'user' : 'environment')
      setSilent(noSound)
      setStep('live')
      attachStream(stream)
    } catch (err: any) {
      const block = await cameraBlock(err)
      if (!openRef.current) return
      setBlocked(block)
      setCameraFail(block ? "CirclePact can't open the camera" : err?.name === 'NotReadableError' ? 'Another app is using the camera. Close it, then try again.' : "The camera didn't open here.")
    }
  }

  const flipCamera = async () => {
    if (recording) return
    const next = facing === 'environment' ? 'user' : 'environment'
    streamRef.current?.getTracks().forEach((track) => track.stop())
    try {
      attachStream((await requestStream(next)).stream)
      setFacing(next)
    } catch {
      try {
        attachStream((await requestStream(facing)).stream)
      } catch {
        setCameraFail("Couldn't switch cameras.")
        setStep('idle')
      }
    }
  }

  useEffect(() => {
    if (!isOpen) {
      autoStarted.current = false
      return
    }
    if (!autoStart || autoStarted.current || !inPageSupported || step !== 'idle') return
    autoStarted.current = true
    void openLiveCamera()
    // openLiveCamera is stable enough for a one-shot start; re-running it would reopen the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoStart, inPageSupported, step])

  // Allowed it in Settings and came back: open the camera without another tap.
  const reopenRef = useRef(openLiveCamera)
  useEffect(() => {
    reopenRef.current = openLiveCamera
  })
  useEffect(() => {
    if (!isOpen || step !== 'idle' || !blocked) return
    const onReturn = async () => {
      if (document.visibilityState !== 'visible') return
      if (pickingRef.current) {
        pickingRef.current = false
        return
      }
      if ((await cameraAllowed()) && openRef.current) void reopenRef.current()
    }
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
  }, [isOpen, step, blocked])

  const waitingForCamera = isOpen && autoStart && step === 'idle' && !notice && !cameraFail && !comingSoon && inPageSupported !== false
  useEffect(() => {
    setSlowOpen(false)
    if (!waitingForCamera) return
    const timer = window.setTimeout(() => setSlowOpen(true), 8000)
    return () => window.clearTimeout(timer)
  }, [waitingForCamera])

  const handPhoto = (blob: Blob | null) => {
    if (!blob) {
      setNotice("Couldn't take the photo. Try again.")
      return
    }
    stopStream()
    if (liveOnly && onCaptured) {
      onCaptured({ blob, contentType: 'image/jpeg', duration: 0 })
      return
    }
    replaceClip({ blob, contentType: 'image/jpeg', duration: 0, url: URL.createObjectURL(blob) })
    reset()
    setStep('preview')
  }

  /** A still from the live camera: exactly what's on screen, look, effect and selfie mirror included. */
  const takePhoto = () => {
    const video = liveVideoRef.current
    if (!video || !video.videoWidth) {
      setNotice('The camera is still starting. Try again in a second.')
      return
    }
    setNotice(null)
    if (pipeline.ready && pipeline.canvasRef.current) {
      pipeline.canvasRef.current.toBlob(handPhoto, 'image/jpeg', 0.92)
      return
    }
    const scale = Math.min(1, 2048 / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (facing === 'user') {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(handPhoto, 'image/jpeg', 0.9)
  }

  const finishRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
  }

  /** Record the canvas on screen (look and effect baked in), with the microphone. */
  const filteredStream = (stream: MediaStream): MediaStream => {
    const canvas = pipeline.canvasRef.current
    if (!pipeline.ready || !canvas || typeof (canvas as any).captureStream !== 'function') return stream
    const out = (canvas as any).captureStream(30) as MediaStream
    stream.getAudioTracks().forEach((track) => out.addTrack(track))
    return out
  }

  const startRecording = () => {
    const source = streamRef.current
    if (!source) return
    const stream = filteredStream(source)
    const mimeType = RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
    const recorderOptions: MediaRecorderOptions = {
      videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
      ...(mimeType ? { mimeType } : {}),
    }
    const recorder = new MediaRecorder(stream, recorderOptions)
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }
    recorder.onstop = () => {
      const seconds = (performance.now() - startedAtRef.current) / 1000
      const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0]
      stopStream()
      void acceptBlob(new Blob(chunks, { type }), seconds)
    }
    recorderRef.current = recorder
    startedAtRef.current = performance.now()
    setElapsed(0)
    recorder.start()
    setRecording(true)
    tickRef.current = window.setInterval(() => {
      setElapsed(Math.min(STORY_MAX_SECONDS, (performance.now() - startedAtRef.current) / 1000))
    }, 100)
    stopTimerRef.current = window.setTimeout(finishRecording, STORY_MAX_SECONDS * 1000)
  }

  // Retake goes straight back to the camera, not to the intro screen.
  const retake = () => {
    replaceClip(null)
    reset()
    setNotice(null)
    setStep('idle')
    if (inPageSupported) void openLiveCamera()
  }

  if (!isOpen) return null

  if (trimSource) {
    return (
      <TrimSheet
        blob={trimSource.blob}
        duration={trimSource.duration}
        onCancel={() => setTrimSource(null)}
        onDone={(clip) => {
          setTrimSource(null)
          void acceptBlob(clip.blob, clip.duration)
        }}
      />
    )
  }

  const busy = phase === 'requesting' || phase === 'uploading' || phase === 'saving'
  const ringRadius = 46
  const ringLength = 2 * Math.PI * ringRadius

  const phoneInputs = (
    <>
      <input ref={phonePhotoRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />
      <input ref={phoneVideoRef} type="file" accept="video/*" capture="environment" className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />
    </>
  )

  // Opening straight on the camera: show a dark "opening" screen, not the start
  // screen, until the camera is up or it fails (then the start screen explains why).
  const opening = autoStart && step === 'idle' && !notice && !cameraFail && !comingSoon && inPageSupported !== false
  if (opening) {
    return (
      <div role="dialog" aria-modal="true" aria-label="Opening camera" className="fixed inset-0 z-[80] flex flex-col bg-black text-white">
        <header className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button type="button" onClick={closeSheet} aria-label="Close camera" className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: 'rgba(255,255,255,0.18)' }}>
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <p className="text-[15px] font-semibold" style={{ color: 'rgba(255,255,255,0.8)' }} aria-live="polite">
            {slowOpen ? 'The camera is taking a while.' : 'Opening camera…'}
          </p>
          {slowOpen && (
            <div className="flex w-full max-w-[260px] flex-col gap-2.5">
              {hasPhoneCamera() && (
                <button type="button" onClick={() => pickFrom(lockMode === 'video' ? phoneVideoRef : phonePhotoRef)} className="h-12 rounded-full bg-white text-[15px] font-extrabold text-[var(--ink)]">
                  Use your phone&apos;s camera
                </button>
              )}
              <button type="button" onClick={() => pickFrom(cameraInputRef)} className="h-12 rounded-full bg-white text-[15px] font-semibold text-[var(--ink)]">
                Choose from gallery
              </button>
              <button type="button" onClick={() => { setSlowOpen(false); void openLiveCamera() }} className="h-12 rounded-full text-[15px] font-semibold text-white" style={{ border: '1px solid rgba(255,255,255,0.4)' }}>
                Try again
              </button>
            </div>
          )}
        </div>
        <input ref={cameraInputRef} type="file" accept="image/*,video/*" className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />
        {phoneInputs}
      </div>
    )
  }

  if (step === 'live') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Record a moment"
        className="fixed inset-0 z-[80] bg-black text-white"
        // Swipe sideways on the camera to change look.
        onTouchStart={(e) => {
          const target = e.target as HTMLElement
          swipeStart.current = target.closest('button, [role="radiogroup"], [role="tablist"]') ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }
        }}
        onTouchEnd={(e) => {
          const start = swipeStart.current
          swipeStart.current = null
          if (!start || recording || !pipeline.ready) return
          const dx = e.changedTouches[0].clientX - start.x
          const dy = e.changedTouches[0].clientY - start.y
          if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
          const i = CAMERA_FILTERS.findIndex((f) => f.id === filterId)
          const next = (i + (dx < 0 ? 1 : -1) + CAMERA_FILTERS.length) % CAMERA_FILTERS.length
          pickLook(CAMERA_FILTERS[next].id)
        }}
      >
        <video
          ref={liveVideoRef}
          muted
          playsInline
          className={`absolute inset-0 h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
        />
        {/* The drawn camera (look + effect) sits over the raw video once it's running. */}
        <canvas ref={pipeline.canvasRef} className="absolute inset-0 h-full w-full object-cover" style={{ opacity: pipeline.ready ? 1 : 0 }} aria-hidden="true" />
        {lookToast && (
          <div key={lookToast.key} className="cp-look-toast pointer-events-none absolute inset-x-0 top-[38%] text-center text-[34px] font-bold tracking-[-0.03em]" style={{ textShadow: '0 2px 14px rgba(0,0,0,0.45)' }} aria-live="polite">
            {lookToast.name}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.6), rgba(0,0,0,0))' }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56" style={{ background: 'linear-gradient(0deg, rgba(0,0,0,0.65), rgba(0,0,0,0))' }} />

        <header className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={closeSheet}
            aria-label="Close camera"
            className="flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: 'rgba(255,255,255,0.18)' }}
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center pt-1 text-center" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.4)' }}>
            <LogoMark size={20} tone="cream" />
            {pactTitle && <div className="mt-1 max-w-full truncate text-[13px] font-semibold" style={{ color: 'rgba(244,239,228,0.92)' }}>{pactTitle}</div>}
            {streak > 0 && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-extrabold" style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF' }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 4-3 6-3 10a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 5 5 5 8a9 9 0 0 1-18 0c0-6 6-8 9-13z" /></svg>
                {streak}-day streak, keep it going
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => void flipCamera()}
            disabled={recording}
            aria-label={facing === 'environment' ? 'Switch to front camera' : 'Switch to back camera'}
            className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40"
            style={{ background: 'rgba(255,255,255,0.18)' }}
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </header>

        <input ref={cameraInputRef} type="file" accept="image/*,video/*" className="sr-only" onChange={(event) => { stopStream(); onFilePicked(event) }} tabIndex={-1} aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
          {pipeline.ready && !recording && (
            <CameraEffectsBar
              looks={CAMERA_FILTERS}
              lookId={filterId}
              onLook={pickLook}
              effectId={effectId}
              onEffect={setEffectId}
              effectStatus={pipeline.effectStatus}
            />
          )}
          <p className="text-[14px] font-semibold tabular-nums" aria-live="polite" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.4)' }}>
            {recording ? `${Math.ceil(STORY_MAX_SECONDS - elapsed)} s left` : notice ? notice : effectId !== 'none' && pipeline.effectStatus === 'loading' ? 'Loading effects… first time only.' : effectId !== 'none' && pipeline.effectStatus === 'error' ? "Effects couldn't load here. Looks still work." : effectId !== 'none' && pipeline.effectStatus === 'ready' && !pipeline.faceFound ? 'Point the camera at a face.' : mode === 'photo' ? 'Tap to take a photo.' : silent && !recording ? 'No sound: CirclePact can\'t use the microphone.' : `Tap to record. Stops at ${STORY_MAX_SECONDS} seconds.`}
          </p>
          <div className="flex w-full items-center justify-between px-9">
          {liveOnly ? (
            <span className="size-[52px]" aria-hidden="true" />
          ) : (
          <button
            type="button"
            onClick={() => pickFrom(cameraInputRef)}
            disabled={recording}
            aria-label="Choose a photo or video from your library"
            className="flex size-[52px] items-center justify-center rounded-[14px] disabled:opacity-0"
            style={{ border: '2px solid #FFFFFF', background: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
          >
            <Images className="h-5 w-5" aria-hidden="true" />
          </button>
          )}
          {mode === 'photo' ? (
            <div className="relative flex h-[104px] w-[104px] items-center justify-center">
              <span className="absolute inset-[4px] rounded-full" style={{ border: '5px solid #FFFFFF' }} aria-hidden="true" />
              <button
                type="button"
                onClick={takePhoto}
                aria-label="Take a photo"
                className="relative h-[76px] w-[76px] rounded-full transition active:scale-90"
                style={{ background: '#FFFFFF' }}
              />
            </div>
          ) : (
          <div className="relative flex h-[104px] w-[104px] items-center justify-center">
            <svg viewBox="0 0 104 104" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="52" cy="52" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="5" />
              <circle cx="52" cy="52" r={ringRadius} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray={ringLength} strokeDashoffset={ringLength * (1 - elapsed / STORY_MAX_SECONDS)} />
            </svg>
            <button
              type="button"
              onClick={recording ? finishRecording : startRecording}
              aria-label={recording ? 'Stop recording' : 'Start recording'}
              className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full"
              style={{ background: recording ? '#D64545' : '#fff', color: recording ? '#fff' : '#17181D' }}
            >
              {recording ? <Square className="h-6 w-6" fill="currentColor" /> : <Circle className="h-7 w-7" fill="currentColor" />}
            </button>
          </div>
          )}
          <span className="size-[52px]" aria-hidden="true" />
          </div>
          {!recording && !lockMode && (
            <div className="flex gap-1 rounded-full p-1" role="radiogroup" aria-label="Photo or video" style={{ background: 'rgba(0,0,0,0.35)' }}>
              {(['photo', 'video'] as Mode[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={mode === option}
                  onClick={() => setMode(option)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-extrabold"
                  style={mode === option ? { background: '#FFFFFF', color: '#17181D' } : { color: '#FFFFFF' }}
                >
                  {option === 'photo' ? 'Photo' : 'Video'}
                </button>
              ))}
            </div>
          )}
          {onSkip && !recording && (
            <button type="button" onClick={() => { stopStream(); onSkip() }} className="min-h-11 px-4 text-[14px] font-bold underline underline-offset-4" style={{ color: '#FFFFFF', textShadow: '0 1px 6px rgba(0,0,0,0.4)' }}>
              Skip, Start Without Day 1
            </button>
          )}
        </div>
      </div>
    )
  }

  // Reviewing the shot: the photo or video fills the screen (no beige), with the
  // pact on top and Retake / Post at the bottom. Posting fills a green bar; done is a green tick.
  if (step === 'preview' && clip) {
    const photo = isPhotoClip(clip)
    const glass = { background: 'rgba(0,0,0,0.38)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' } as React.CSSProperties
    const permissionError = phase === 'error' && !!error && isParticipantPermissionError(error)
    return (
      <div role="dialog" aria-modal="true" aria-label="Post a moment" className="fixed inset-0 z-[80] overflow-hidden bg-black text-white">
        {photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={clip.url} alt="" aria-hidden="true" className="absolute inset-0 size-full scale-125 object-cover opacity-80 blur-3xl saturate-150" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={clip.url} alt="Your photo" className="absolute inset-0 size-full object-contain" />
          </>
        ) : (
          <video src={clip.url} autoPlay loop muted playsInline className="absolute inset-0 size-full object-cover" />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-black/85 via-black/45 to-transparent" />

        <header className="absolute inset-x-0 top-0 z-10 flex items-center gap-3 px-4" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
          <button type="button" onClick={closeSheet} disabled={busy} aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-40" style={glass}>
            <X className="size-5" />
          </button>
          <div className="min-w-0" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}>
            <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-white/75">{phase === 'done' ? 'Posted to' : 'Posting to'}</p>
            <p className="truncate text-[17px] font-extrabold tracking-[-0.02em]">{pactTitle || 'Your pact'}</p>
          </div>
          <span className="ml-auto shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold tabular-nums text-white/90" style={glass}>
            {photo ? 'Photo' : `${clip.duration.toFixed(1)} s`} · {formatMb(clip.blob.size)}
          </span>
        </header>

        <div className="absolute inset-x-0 bottom-0 z-10 px-4" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
          {phase === 'done' ? (
            <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
              <span className="flex size-16 items-center justify-center rounded-full" style={{ background: '#16A34A', boxShadow: '0 0 0 6px rgba(22,163,74,0.25)' }}>
                <Check className="size-8 text-white" strokeWidth={3} aria-hidden="true" />
              </span>
              <p className="text-[20px] font-extrabold">Moment posted</p>
              <p className="-mt-2 text-[14px] text-white/80">Today counts for this pact.</p>
              {proofId && <AskCirclePanel pactId={pactId} proofId={proofId} dark />}
              <button type="button" onClick={closeSheet} className="h-14 w-full rounded-full bg-white text-[16px] font-extrabold text-[var(--navy)]">
                Done
              </button>
            </div>
          ) : busy ? (
            <div className="flex flex-col gap-2.5" aria-live="polite">
              <p className="text-[15px] font-bold">
                {phase === 'requesting' ? 'Getting ready…' : phase === 'uploading' ? `Uploading · ${Math.round(progress * 100)}%` : 'Saving your moment…'}
              </p>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full transition-[width]" style={{ width: `${Math.round((phase === 'saving' ? 1 : progress) * 100)}%`, background: '#22C55E' }} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {permissionError ? (
                <div role="alert" className="rounded-[16px] px-4 py-3 text-[14px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>
                  <p>Join this pact to post a moment.</p>
                  <div className="mt-3 flex gap-3">
                    {canJoin && onJoin && <button type="button" onClick={async () => { const joined = await onJoin(); if (joined && clip) await post({ blob: clip.blob, contentType: clip.contentType, durationSeconds: clip.duration, caption: note, feeling, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null }) }} className="h-11 flex-1 rounded-full bg-[var(--navy)] text-sm font-bold text-white">Join this pact</button>}
                    <button type="button" onClick={closeSheet} className="h-11 flex-1 rounded-full border border-[#E9B4AE] text-sm font-bold">Close</button>
                  </div>
                </div>
              ) : phase === 'error' && error ? (
                <p role="alert" className="rounded-[16px] px-4 py-3 text-[14px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{error}</p>
              ) : null}
              {notePrompt && !permissionError && (
                <div className="flex items-center gap-1.5" role="group" aria-label="How did it feel? (optional)">
                  {FEELINGS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      aria-pressed={feeling === f.value}
                      onClick={() => setFeeling((v) => (v === f.value ? null : f.value))}
                      className="h-10 flex-1 rounded-full text-[13.5px] font-extrabold"
                      style={feeling === f.value ? { background: '#fff', color: f.color } : glass}
                    >
                      {f.label}
                    </button>
                  ))}
                  {metricUnit && (
                    <label className="flex h-10 w-[92px] shrink-0 items-center gap-1 rounded-full pl-3 pr-2.5" style={glass}>
                      <span className="sr-only">Today’s {metricUnit} (optional)</span>
                      <input
                        value={metric}
                        onChange={(e) => setMetric(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 7))}
                        inputMode="decimal"
                        placeholder="0"
                        className="w-full min-w-0 bg-transparent text-[14px] font-bold text-white outline-none placeholder:text-white/60"
                      />
                      <span className="shrink-0 text-[12px] font-bold text-white/80">{metricUnit}</span>
                    </label>
                  )}
                </div>
              )}
              {notePrompt && !permissionError && (
                <label className="block">
                  <span className="sr-only">Day note (optional)</span>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 120))}
                    maxLength={120}
                    placeholder={notePrompt}
                    enterKeyHint="done"
                    className="h-12 w-full rounded-full px-4 text-[15px] font-semibold text-white outline-none placeholder:text-white/70 focus:ring-2 focus:ring-white/70"
                    style={glass}
                  />
                </label>
              )}
              {phase === 'error' && error && !permissionError && !retryable ? (
                <button type="button" onClick={closeSheet} className="h-14 w-full rounded-full bg-white text-[16px] font-extrabold text-[var(--ink)]">Close</button>
              ) : !permissionError && (
                <div className="flex gap-3">
                  <button type="button" onClick={retake} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full text-[16px] font-bold text-white" style={glass}>
                    <RotateCcw className="size-[18px]" aria-hidden="true" />
                    Retake
                  </button>
                  <button
                    type="button"
                    disabled={comingSoon}
                    onClick={() => {
                      if (onCaptured) {
                        onCaptured({ blob: clip.blob, contentType: clip.contentType, duration: clip.duration, note, feeling, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null })
                        return
                      }
                      void post({ blob: clip.blob, contentType: clip.contentType, durationSeconds: clip.duration, caption: note, feeling, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null })
                    }}
                    className="flex h-14 flex-[1.4] items-center justify-center gap-2 rounded-full bg-white text-[16px] font-extrabold text-[var(--navy)] disabled:opacity-50"
                    style={{ boxShadow: '0 10px 24px -10px rgba(0,0,0,0.6)' }}
                  >
                    <Check className="size-5" strokeWidth={3} aria-hidden="true" />
                    {comingSoon ? STORIES_COMING_SOON : onCaptured ? 'Use this' : phase === 'error' ? 'Try again' : 'Post'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Post a moment" className="fixed inset-0 z-[80] flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="text-[17px] font-bold tracking-[-0.02em]">Post a moment</p>
          {pactTitle && <p className="truncate text-[13px] text-[var(--muted)]">{pactTitle}</p>}
        </div>
        <button
          type="button"
          onClick={closeSheet}
          disabled={busy}
          aria-label="Close"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--hairline)] text-[var(--ink)] disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <input ref={cameraInputRef} type="file" accept="image/*,video/*" className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />
      {phoneInputs}

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {step === 'idle' && (() => {
          const libraryButton = (primary: boolean) => (
            <button
              type="button"
              onClick={() => pickFrom(cameraInputRef)}
              disabled={checking}
              className={`flex h-14 w-full items-center justify-center gap-2 rounded-full text-[16px] font-extrabold disabled:opacity-60 ${primary ? 'text-white' : 'border-[1.5px] border-[var(--navy)] text-[var(--navy)]'}`}
              style={primary ? { background: 'var(--navy)' } : undefined}
            >
              <Images className="h-5 w-5" aria-hidden="true" />
              Choose from library
            </button>
          )
          if (comingSoon) {
            return (
              <p className="rounded-[16px] border border-dashed border-[var(--seat-border)] px-4 py-4 text-[14px] text-[var(--muted)]">
                {STORIES_COMING_SOON}. Posting opens once it&apos;s ready.
              </p>
            )
          }
          // The camera didn't open. Posting comes first: the phone's own camera still works, then
          // the library. How to allow the in-app camera sits below.
          if (cameraFail) {
            const phone = hasPhoneCamera()
            const steps = blocked ? allowCameraSteps(blocked) : []
            const outline = 'flex h-14 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[var(--navy)] text-[16px] font-extrabold text-[var(--navy)] disabled:opacity-60'
            const solid = 'flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[16px] font-extrabold text-white disabled:opacity-60'
            const retry = inPageSupported && (
              <button
                type="button"
                onClick={() => void openLiveCamera()}
                disabled={checking}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-[var(--ink)] disabled:opacity-60"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Try the camera again
              </button>
            )
            return (
              <>
                <section role="alert" className="flex gap-3 rounded-[22px] border border-[var(--hairline)] bg-[var(--card)] p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full" style={{ background: '#FDE8E6', color: '#B42318' }} aria-hidden="true">
                    <CameraOff className="size-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-extrabold leading-snug tracking-[-0.015em]">
                      {blocked === 'dismissed' ? 'CirclePact needs your OK to use the camera' : cameraFail}
                    </h2>
                    <p className="mt-0.5 text-[14px] leading-snug text-[var(--muted)]">
                      {blocked === 'dismissed' ? 'Tap Try the camera again, then choose Allow.' : phone ? "You can still post with your phone's own camera." : liveOnly ? 'Allow it below, then try again.' : 'You can still post from your library.'}
                    </p>
                  </div>
                </section>
                {notice && (
                  <p role="alert" className="rounded-[16px] px-4 py-3 text-[14px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{notice}</p>
                )}
                <div className="flex flex-col gap-2.5">
                  {phone && lockMode !== 'video' && (
                    <button type="button" onClick={() => pickFrom(phonePhotoRef)} disabled={checking} className={solid}>
                      <Camera className="h-5 w-5" aria-hidden="true" />
                      {checking ? 'Getting it ready…' : 'Take a photo'}
                    </button>
                  )}
                  {phone && lockMode !== 'photo' && (
                    <button type="button" onClick={() => pickFrom(phoneVideoRef)} disabled={checking} className={lockMode === 'video' ? solid : outline}>
                      <Video className="h-5 w-5" aria-hidden="true" />
                      Record a video
                    </button>
                  )}
                  {!liveOnly && libraryButton(!phone)}
                  {steps.length === 0 && retry}
                </div>
                {steps.length > 0 && (
                  <section className="rounded-[22px] border border-[var(--hairline)] bg-[var(--card)] p-4 pb-2">
                    <h3 className="text-[15px] font-extrabold">To allow the camera in CirclePact</h3>
                    <ol className="mt-2.5 flex flex-col gap-2 text-[14px] leading-snug">
                      {steps.map((stepText, index) => (
                        <li key={stepText} className="flex gap-2.5">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold text-white" style={{ background: 'var(--navy)' }}>{index + 1}</span>
                          <span className="min-w-0 break-words pt-0.5">{stepText}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-1.5">{retry}</div>
                  </section>
                )}
                {!introText && <p className="text-center text-[12.5px] text-[var(--muted)]">{STORY_LIMITS_TEXT}</p>}
              </>
            )
          }
          return (
            <>
              <p className="text-[15px] leading-relaxed text-[var(--ink)]">
                {introText ?? "Take it now or pick one you already have. It goes on today's day of your pact."}
              </p>
              <div className="flex flex-1 flex-col items-center justify-center gap-5 py-4">
                {inPageSupported && (
                  <button
                    type="button"
                    onClick={() => void openLiveCamera()}
                    disabled={checking}
                    className="flex h-[168px] w-[168px] flex-col items-center justify-center gap-2 rounded-full text-[17px] font-extrabold text-white shadow-[0_0_0_6px_var(--paper),0_0_0_8px_var(--navy),0_14px_30px_rgba(31,58,147,0.28)] transition active:scale-95 disabled:opacity-60"
                    style={{ background: 'var(--navy)' }}
                  >
                    <Camera className="h-9 w-9" strokeWidth={2} aria-hidden="true" />
                    Open camera
                  </button>
                )}
                {!liveOnly && <div className="w-full max-w-[300px]">{libraryButton(!inPageSupported)}</div>}
              </div>
              {notice && (
                <p role="alert" className="rounded-[16px] border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-[14px] text-[var(--ink)]">
                  {notice}
                </p>
              )}
              {!introText && <p className="text-center text-[12.5px] text-[var(--muted)]">{STORY_LIMITS_TEXT}</p>}
            </>
          )
        })()}

        {step === 'preview' && clip && (
          <div className="flex flex-col items-center gap-4">
            {isPhotoClip(clip) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={clip.url} alt="Your photo" className="max-h-[56vh] w-full max-w-[300px] rounded-[6px] bg-[var(--ink)] object-contain" />
            ) : (
              <video src={clip.url} autoPlay loop muted playsInline className="aspect-[9/16] w-full max-w-[300px] rounded-[6px] bg-[var(--ink)] object-cover" />
            )}
            <p className="text-[13px] tabular-nums text-[var(--muted)]">
              {isPhotoClip(clip) ? 'Photo' : `${clip.duration.toFixed(1)} s`} · {formatMb(clip.blob.size)}
            </p>

            {phase === 'done' ? (
              <div className="flex w-full flex-col items-center gap-3 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ border: '3px solid var(--navy)', color: 'var(--navy)' }}>
                  <Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <p className="text-[16px] font-semibold">Moment posted.</p>
                {proofId && <AskCirclePanel pactId={pactId} proofId={proofId} />}
                <button type="button" onClick={closeSheet} className="h-12 w-full rounded-full text-[15px] font-semibold" style={{ background: 'var(--navy)', color: '#fff' }}>
                  Done
                </button>
              </div>
            ) : busy ? (
              <div className="flex w-full flex-col gap-2" aria-live="polite">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                  <div className="h-full rounded-full bg-[var(--navy)] transition-[width]" style={{ width: `${Math.round((phase === 'saving' ? 1 : progress) * 100)}%` }} />
                </div>
                <p className="text-[14px] text-[var(--muted)]">
                  {phase === 'requesting' ? 'Getting ready to upload…' : phase === 'uploading' ? `Uploading ${Math.round(progress * 100)}%` : 'Saving your moment…'}
                </p>
              </div>
            ) : (
              <>
                {phase === 'error' && error && isParticipantPermissionError(error) ? (
                  <div role="alert" className="w-full rounded-[6px] border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-[14px] text-[var(--ink)]">
                    <p>Join this pact to post a moment</p>
                    <div className="mt-3 flex gap-3">
                      {canJoin && onJoin && <button type="button" onClick={async () => { const joined = await onJoin(); if (joined && clip) await post({ blob: clip.blob, contentType: clip.contentType, durationSeconds: clip.duration, caption: note, feeling, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null }) }} className="h-10 flex-1 rounded-full bg-[var(--navy)] text-sm font-semibold text-white">Join this pact</button>}
                      <button type="button" onClick={closeSheet} className="h-10 flex-1 rounded-full border border-[var(--hairline)] text-sm font-semibold">Close</button>
                    </div>
                  </div>
                ) : phase === 'error' && error && (
                  <p role="alert" className="w-full rounded-[6px] border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-[14px] text-[var(--ink)]">
                    {error}
                  </p>
                )}
                {phase === 'error' && error && !isParticipantPermissionError(error) && !retryable ? (
                  <button type="button" onClick={closeSheet} className="h-12 w-full rounded-full border border-[var(--hairline)] text-[15px] font-semibold">Close</button>
                ) : !(phase === 'error' && error && isParticipantPermissionError(error)) && <div className="flex w-full gap-3">
                  <button
                    type="button"
                    onClick={retake}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-[var(--navy)] text-[15px] font-semibold text-[var(--navy)]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Retake
                  </button>
                  <button
                    type="button"
                    disabled={comingSoon}
                    onClick={() => {
                      if (onCaptured) {
                        onCaptured({ blob: clip.blob, contentType: clip.contentType, duration: clip.duration, note, feeling, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null })
                        return
                      }
                      void post({ blob: clip.blob, contentType: clip.contentType, durationSeconds: clip.duration, caption: note, feeling, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null })
                    }}
                    className="h-12 flex-1 rounded-full text-[15px] font-semibold disabled:bg-[var(--card-muted)] disabled:text-[var(--muted)]"
                    style={comingSoon ? undefined : { background: 'var(--navy)', color: '#fff' }}
                  >
                    {comingSoon ? STORIES_COMING_SOON : onCaptured ? 'Use this' : phase === 'error' ? 'Try again' : 'Post'}
                  </button>
                </div>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function isParticipantPermissionError(error: string) {
  const text = error.toLowerCase()
  return text.includes('only pact participants can post stories') || text.includes('only pact members can submit proof')
}
