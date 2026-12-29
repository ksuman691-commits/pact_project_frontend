'use client'

import { lockScroll } from '@/lib/scrollLock'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Check, Circle, Film, ImageIcon as Images, RefreshCw, RotateCcw, Square, Video, X } from 'lucide-react'
import LogoMark from '@/components/LogoMark'
import MomentGif from '@/components/MomentGif'
import { GIFS, GIF_CREDIT } from '@/lib/gifs'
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
import TextPostSheet, { forgetDraft, type Words } from './TextPostSheet'
import type { PostStart } from '@/components/pacts/PostChoices'
import { useTextAudience } from '@/lib/api/pactTexts'
import {
  isImageFile,
  preparePhoto,
  isDurationAllowed,
  readVideoDuration,
  resolveVideoType,
  STORIES_COMING_SOON,
  STORY_MAX_BYTES,
  STORY_MAX_SECONDS,
} from '@/lib/stories'
import { useBackToClose } from '@/hooks/useBackToClose'
import { useTodayStatus } from '@/hooks/useTodayStatus'
import { leftUntil } from '@/lib/timeLeft'
import Sheet, { PactTicket, SheetButton, SheetGroup, SheetTiles, SheetTitle, type SheetTile } from '@/components/ui/Sheet'
import { slot, slotOf } from '@/lib/pactWhen'

interface Clip {
  blob: Blob
  contentType: string
  /** Seconds for a video; 0 for a photo. */
  duration: number
  url: string
}

type Mode = 'photo' | 'video'
const MODE_KEY = 'cp-camera-mode'
const NOTE_MAX = 120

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
  onCaptured?: (clip: { blob: Blob; contentType: string; duration: number; note?: string; gif?: string | null; metricValue?: number | null }) => void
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
  /** Which one to open on for someone who has never picked, when both are allowed. */
  firstMode?: Mode
  /** Replaces the pact blurb on the start screen. */
  introText?: string
  /** The day note's placeholder, by where the pact is ("Why are you starting?"). Shows the note box when set. */
  notePrompt?: string | null
  /** The pact's unit ("km", "pages") when its title has one: shows a number box. */
  metricUnit?: string | null
  /** "tomorrow" or "1 Jan" while the pact hasn't started: a moment posted now is Day 0. */
  starts?: string | null
  /** Posting several pacts in a row: the one after this. Once posted, the sheet moves on by itself. */
  nextTitle?: string | null
  /** Who can read a text posted here (lib/api/pactTexts textAudience). */
  textAudience?: string | null
  /**
   * Dare proof: the photo or video is sent and shown exactly as shot. The camera shows its whole
   * picture (not cropped to the screen), the review has nothing behind it, and a photo from the
   * library goes up as the file it is.
   */
  asShot?: boolean
  /** What was picked on the Post button (PostChoices). Without it, the camera. */
  start?: PostStart | null
}

type Step = 'idle' | 'live' | 'preview' | 'text'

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

export default function StoryCaptureSheet({ isOpen, onClose, pactId, pactTitle: rawTitle, canJoin = false, onJoin, initialClip = null, onCaptured, autoStart = true, onSkip, liveOnly = false, lockMode, firstMode = 'video', introText, notePrompt = null, metricUnit = null, starts = null, nextTitle = null, textAudience = null, asShot = false, start = null }: StoryCaptureSheetProps) {
  useBackToClose(isOpen, onClose)
  const pactTitle = rawTitle ? cleanTitle(rawTitle) : rawTitle
  const [step, setStep] = useState<Step>(initialClip ? 'preview' : 'idle')
  const [clip, setClip] = useState<Clip | null>(initialClip)
  const audience = useTextAudience(pactId, textAudience, isOpen && step === 'text')
  // Opened on words: straight there, with no camera screen in between.
  const [wasOpen, setWasOpen] = useState(false)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen && start?.kind === 'text') setStep('text')
  }
  // From the Post button, or added while writing.
  const [added, setAdded] = useState<File | null>(null)
  const picked = added ?? (start?.kind === 'gallery' ? start.file : null)
  // Words written first go along as the photo's note, whatever their length.
  const [carried, setCarried] = useState(false)
  const [noteMax, setNoteMax] = useState(NOTE_MAX)
  const carry = (words: Words) => {
    if (!notePrompt || (!words.text && !words.gif)) return
    setNote(words.text)
    setNoteMax(Math.max(NOTE_MAX, words.text.length))
    setGif(words.gif)
    setCarried(true)
  }
  // The one-line day note (saved as the moment's caption).
  const [note, setNote] = useState('')
  const [gif, setGif] = useState<string | null>(null)
  const [gifsOpen, setGifsOpen] = useState(false)
  const [metric, setMetric] = useState('')
  const metricValue = metric.trim() ? Number(metric.replace(',', '.')) : null
  const [notice, setNotice] = useState<string | null>(null)
  // Why the in-app camera didn't open, and who refused it when someone did. Kept apart from
  // `notice`, so a problem with a picked file doesn't replace it.
  const [cameraFail, setCameraFail] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<CameraBlock | null>(null)
  const [showSteps, setShowSteps] = useState(false)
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
  const [mode, setModeState] = useState<Mode>(lockMode ?? firstMode)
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
  // In Video the library shows videos, in Photo it shows photos (iPhones opened on photos for both).
  const libraryAccept = (kind: Mode | undefined) => (kind === 'video' ? 'video/*' : kind === 'photo' ? 'image/*' : 'image/*,video/*')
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
  const todayPact = useTodayStatus().pacts.find((p) => Number(p.id) === pactId)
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
      const last = localStorage.getItem(MODE_KEY)
      if (!lockMode && (last === 'photo' || last === 'video')) setModeState(last)
    } catch {
      // Private mode: start on firstMode.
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
    setShowSteps(false)
    setBlocked(null)
    setStep('idle')
    setNote('')
    setNoteMax(NOTE_MAX)
    setCarried(false)
    setAdded(null)
    setGif(null)
    setGifsOpen(false)
    setMetric('')
    reset()
    onClose()
  }, [onClose, replaceClip, reset, stopStream])

  useEffect(() => {
    if (phase !== 'done' || !nextTitle) return
    const timer = window.setTimeout(closeSheet, 1800)
    return () => window.clearTimeout(timer)
  }, [phase, nextTitle, closeSheet])

  // The words went up with the photo, so they aren't waiting as a draft any more.
  useEffect(() => {
    if (phase === 'done' && carried) forgetDraft(pactId)
  }, [phase, carried, pactId])

  useEffect(() => () => stopStream(), [stopStream])

  useEffect(() => {
    if (!isOpen) return
    const unlock = lockScroll()
    return () => {
      unlock()
    }
  }, [isOpen])

  const acceptPhoto = async (file: Blob & { name?: string }) => {
    setNotice(null)
    setChecking(true)
    const ready = await preparePhoto(file, asShot)
    setChecking(false)
    if (!openRef.current) return
    if (!ready) {
      setNotice("That photo couldn't be used. Try another one under " + (asShot ? '30 MB.' : '10 MB.'))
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
    if (!openRef.current) return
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
    setShowSteps(false)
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
      setCameraFail(block ? 'Camera is off for CirclePact' : err?.name === 'NotReadableError' ? 'Another app is using the camera. Close it, then try again.' : "The camera didn't open here.")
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
    // Came here to write, or with a photo from the gallery: the camera stays off.
    if (start && start.kind !== 'camera') autoStarted.current = true
    if (!autoStart || autoStarted.current || !inPageSupported || step !== 'idle') return
    autoStarted.current = true
    void openLiveCamera()
    // openLiveCamera is stable enough for a one-shot start; re-running it would reopen the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoStart, inPageSupported, step, start])

  // The photo or video picked on the Post button.
  const readFile = useRef<File | null>(null)
  useEffect(() => {
    if (!isOpen) readFile.current = null
    if (!isOpen || !picked || readFile.current === picked) return
    readFile.current = picked
    openRef.current = true
    void acceptBlob(picked)
    // One read per picked file; acceptBlob is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, picked])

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
    const scale = asShot ? 1 : Math.min(1, 2048 / Math.max(video.videoWidth, video.videoHeight))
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

  // Words instead of a photo: only on a pact that's being posted to (not dare proof, not a new pact's Day 1,
  // and not while going through several pacts, where the point is each one's photo).
  const canWrite = !onCaptured && !liveOnly && !lockMode && !nextTitle
  const writeText = () => {
    stopStream()
    setNotice(null)
    setCameraFail(null)
    setStep('text')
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
        onCancel={() => {
          setTrimSource(null)
          if (!picked || clip) return
          // Added while writing: back to the words. Picked on the Post button: there's nothing behind this.
          if (added) {
            setAdded(null)
            setStep('text')
          } else closeSheet()
        }}
        onDone={(clip) => {
          setTrimSource(null)
          void acceptBlob(clip.blob, clip.duration)
        }}
      />
    )
  }

  if (step === 'text') {
    const day = todayPact?.day
    return (
      <TextPostSheet
        pactId={pactId}
        pactTitle={pactTitle}
        when={starts ? 'Day 0' : day ? slot(day, Boolean(todayPact?.weekly)) : null}
        audience={audience}
        needed={!starts && day && !todayPact?.posted_today ? (todayPact?.weekly ? slot(day, true).toLowerCase() : `Day ${day}`) : null}
        onClose={closeSheet}
        onFile={(file, words) => {
          carry(words)
          setNotice(null)
          setAdded(file)
          setStep('idle')
        }}
        onCamera={(words) => {
          carry(words)
          setAdded(null)
          setStep('idle')
          if (inPageSupported) void openLiveCamera()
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
      <div role="dialog" aria-modal="true" aria-label={picked ? 'Getting it ready' : 'Opening camera'} className="fixed inset-0 z-[80] flex flex-col bg-black text-white">
        <header className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <button type="button" onClick={closeSheet} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: 'rgba(255,255,255,0.18)' }}>
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <p className="text-[13.5px] font-semibold" style={{ color: 'rgba(255,255,255,0.8)' }} aria-live="polite">
            {picked ? 'Getting it ready…' : slowOpen ? 'The camera is taking a while.' : 'Opening camera…'}
          </p>
          {slowOpen && !picked && (
            <div className="flex w-full max-w-[260px] flex-col gap-2.5">
              {hasPhoneCamera() && (
                <button type="button" onClick={() => pickFrom(lockMode === 'video' ? phoneVideoRef : phonePhotoRef)} className="h-12 rounded-full bg-white text-[13.5px] font-extrabold text-[var(--ink)]">
                  Use your phone&apos;s camera
                </button>
              )}
              <button type="button" onClick={() => pickFrom(cameraInputRef)} className="h-12 rounded-full bg-white text-[13.5px] font-semibold text-[var(--ink)]">
                Choose from gallery
              </button>
              {canWrite && (
                <button type="button" onClick={writeText} className="h-12 rounded-full bg-white text-[13.5px] font-semibold text-[var(--ink)]">
                  Post a text
                </button>
              )}
              <button type="button" onClick={() => { setSlowOpen(false); void openLiveCamera() }} className="h-12 rounded-full text-[13.5px] font-semibold text-white" style={{ border: '0.5px solid rgba(255,255,255,0.4)' }}>
                Try again
              </button>
            </div>
          )}
        </div>
        <input ref={cameraInputRef} type="file" accept={libraryAccept(lockMode)} className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />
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
          className={`absolute inset-0 h-full w-full ${asShot ? 'object-contain' : 'object-cover'} ${facing === 'user' ? '-scale-x-100' : ''}`}
        />
        {/* The drawn camera (look + effect) sits over the raw video once it's running. */}
        <canvas ref={pipeline.canvasRef} className={`absolute inset-0 h-full w-full ${asShot ? 'object-contain' : 'object-cover'}`} style={{ opacity: pipeline.ready ? 1 : 0 }} aria-hidden="true" />
        {lookToast && (
          <div key={lookToast.key} className="cp-look-toast pointer-events-none absolute inset-x-0 top-[38%] text-center text-[28px] font-bold tracking-[-0.015em]" style={{ textShadow: '0 2px 14px rgba(0,0,0,0.45)' }} aria-live="polite">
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
            {pactTitle && <div className="mt-1 max-w-full truncate text-[12.5px] font-semibold" style={{ color: 'rgba(255,255,255,0.92)' }}>{pactTitle}</div>}
            {streak > 0 && (
              <div className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-extrabold" style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF' }}>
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

        <input ref={cameraInputRef} type="file" accept={libraryAccept(mode)} className="sr-only" onChange={(event) => { stopStream(); onFilePicked(event) }} tabIndex={-1} aria-hidden="true" />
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
          <p className="text-[13px] font-semibold tabular-nums" aria-live="polite" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.4)' }}>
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
            aria-label={mode === 'video' ? 'Choose a video from your library' : 'Choose a photo from your library'}
            className="flex size-[52px] items-center justify-center rounded-[14px] disabled:opacity-0"
            style={{ border: '2px solid #FFFFFF', background: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
          >
            {mode === 'video' ? <Film className="h-5 w-5" aria-hidden="true" /> : <Images className="h-5 w-5" aria-hidden="true" />}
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
              style={{ background: recording ? '#D64545' : '#fff', color: recording ? '#fff' : '#20232B' }}
            >
              {recording ? <Square className="h-6 w-6" fill="currentColor" /> : <Circle className="h-7 w-7" fill="currentColor" />}
            </button>
          </div>
          )}
          <span className="size-[52px]" aria-hidden="true" />
          </div>
          {!recording && !lockMode && (
            <div className="flex items-center gap-1 rounded-full p-1" style={{ background: 'rgba(0,0,0,0.35)' }}>
            <div className="flex gap-1" role="radiogroup" aria-label="Photo or video">
              {(['photo', 'video'] as Mode[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={mode === option}
                  onClick={() => setMode(option)}
                  className="h-9 rounded-full px-4 text-[12.5px] font-extrabold"
                  style={mode === option ? { background: '#FFFFFF', color: '#20232B' } : { color: '#FFFFFF' }}
                >
                  {option === 'photo' ? 'Photo' : 'Video'}
                </button>
              ))}
            </div>
            {canWrite && (
              <button type="button" onClick={writeText} aria-label="Post a text instead" className="h-9 rounded-full px-4 text-[12.5px] font-extrabold text-white">
                Text
              </button>
            )}
            </div>
          )}
          {onSkip && !recording && (
            <button type="button" onClick={() => { stopStream(); onSkip() }} className="min-h-11 px-4 text-[13px] font-bold underline underline-offset-4" style={{ color: '#FFFFFF', textShadow: '0 1px 6px rgba(0,0,0,0.4)' }}>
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
            {!asShot && <img src={clip.url} alt="" aria-hidden="true" className="absolute inset-0 size-full scale-125 object-cover opacity-80 blur-3xl saturate-150" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={clip.url} alt="Your photo" className="absolute inset-0 size-full object-contain" />
          </>
        ) : (
          <video src={clip.url} autoPlay loop muted playsInline className={`absolute inset-0 size-full ${asShot ? 'object-contain' : 'object-cover'}`} />
        )}
        {/* Dare proof is reviewed as it is: only enough shade for the buttons to read. */}
        <div className={`pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent ${asShot ? 'h-24' : 'h-40'}`} />
        <div className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent ${asShot ? 'h-28' : 'h-[45%] via-black/45'}`} />

        <header className="absolute inset-x-0 top-0 z-10 flex items-center gap-3 px-4" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
          <button type="button" onClick={closeSheet} disabled={busy} aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-40" style={glass}>
            <X className="size-5" />
          </button>
          <div className="min-w-0" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}>
            <p className="text-[12px] font-bold text-white/75">{phase === 'done' ? 'Posted to' : 'Posting to'}</p>
            <p className="truncate text-[15px] font-extrabold tracking-[-0.01em]">{pactTitle || 'Your pact'}</p>
          </div>
          {!photo && (
            <span className="ml-auto shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold tabular-nums text-white/90" style={glass}>
              {Math.max(1, Math.round(clip.duration))} s
            </span>
          )}
        </header>

        <div className="absolute inset-x-0 bottom-0 z-10 px-4" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
          {phase === 'done' ? (
            <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
              <span className="flex size-16 items-center justify-center rounded-full" style={{ background: '#16A34A', boxShadow: '0 0 0 6px rgba(22,163,74,0.25)' }}>
                <Check className="size-8 text-white" strokeWidth={3} aria-hidden="true" />
              </span>
              <p className="text-[17px] font-extrabold">Moment posted</p>
              <p className="-mt-2 text-[13px] text-white/80">{starts ? `Posted as Day 0. Day 1 starts ${starts}.` : 'Today counts for this pact.'}</p>
              {proofId && !nextTitle && <AskCirclePanel pactId={pactId} proofId={proofId} dark />}
              <button type="button" onClick={closeSheet} className="h-14 w-full rounded-full bg-white text-[14.5px] font-extrabold text-[var(--navy)]">
                <span className="block truncate px-5">{nextTitle ? `Next: ${nextTitle}` : 'Done'}</span>
              </button>
            </div>
          ) : busy ? (
            <div className="flex flex-col gap-2.5" aria-live="polite">
              <p className="text-[13.5px] font-bold">
                {phase === 'requesting' ? 'Getting ready…' : phase === 'uploading' ? `Uploading · ${Math.round(progress * 100)}%` : 'Saving your moment…'}
              </p>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full transition-[width]" style={{ width: `${Math.round((phase === 'saving' ? 1 : progress) * 100)}%`, background: '#22C55E' }} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {picked && <input ref={cameraInputRef} type="file" accept="image/*,video/*" className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />}
              {picked && notice && <p role="alert" className="rounded-[16px] px-4 py-3 text-[13px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{notice}</p>}
              {permissionError ? (
                <div role="alert" className="rounded-[16px] px-4 py-3 text-[13px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>
                  <p>Join this pact to post a moment.</p>
                  <div className="mt-3 flex gap-3">
                    {canJoin && onJoin && <button type="button" onClick={async () => { const joined = await onJoin(); if (joined && clip) await post({ blob: clip.blob, contentType: clip.contentType, durationSeconds: clip.duration, caption: note, gif, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null }) }} className="h-11 flex-1 rounded-full bg-[var(--navy)] text-sm font-bold text-white">Join this pact</button>}
                    <button type="button" onClick={closeSheet} className="h-11 flex-1 rounded-full border border-[#E9B4AE] text-sm font-bold">Close</button>
                  </div>
                </div>
              ) : phase === 'error' && error ? (
                <p role="alert" className="rounded-[16px] px-4 py-3 text-[13px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{error}</p>
              ) : null}
              {gif && !permissionError && (
                // Sits where it will sit on the posted photo.
                <div className="relative self-end">
                  <MomentGif name={gif} size={96} lazy={false} />
                  <button type="button" onClick={() => setGif(null)} aria-label="Remove GIF" className="absolute -right-2 -top-3 flex size-11 items-center justify-center">
                    <span className="flex size-7 items-center justify-center rounded-full bg-white text-[var(--ink)]"><X className="size-4" strokeWidth={2.6} aria-hidden="true" /></span>
                  </button>
                </div>
              )}
              {notePrompt && !permissionError && gifsOpen && (
                <div role="group" aria-label="Pick a GIF" className="rounded-[22px] p-2.5" style={{ ...glass, background: 'rgba(0,0,0,0.62)' }}>
                  <div className="grid max-h-[248px] grid-cols-5 gap-1 overflow-y-auto overscroll-contain">
                    {GIFS.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        aria-label={item.label}
                        aria-pressed={gif === item.name}
                        onClick={() => { setGif(item.name); setGifsOpen(false) }}
                        className={`flex aspect-square items-center justify-center rounded-[14px] transition active:scale-90 ${gif === item.name ? 'bg-white/25' : ''}`}
                      >
                        <MomentGif name={item.name} size={46} />
                      </button>
                    ))}
                  </div>
                  <p className="pt-2 text-center text-[11.5px] font-semibold text-white/70">{GIF_CREDIT}</p>
                </div>
              )}
              {notePrompt && metricUnit && !permissionError && (
                <label className="flex h-12 items-center gap-2 rounded-full px-4" style={glass}>
                  <span className="flex-1 text-[13.5px] font-semibold text-white/80">Today’s {metricUnit} (optional)</span>
                  <input
                    value={metric}
                    onChange={(e) => setMetric(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 7))}
                    inputMode="decimal"
                    placeholder="0"
                    className="w-[84px] min-w-0 bg-transparent text-right text-[16px] font-bold text-white outline-none placeholder:text-white/60"
                  />
                </label>
              )}
              {notePrompt && !permissionError && (
                <div className="flex items-center gap-2">
                  <label className="block min-w-0 flex-1">
                    <span className="sr-only">Day note (optional)</span>
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value.slice(0, noteMax))}
                      maxLength={noteMax}
                      placeholder={notePrompt}
                      enterKeyHint="done"
                      className="h-12 w-full rounded-full px-4 text-[16px] font-semibold text-white outline-none placeholder:text-white/70 focus:ring-2 focus:ring-white/70"
                      style={glass}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setGifsOpen((open) => !open)}
                    aria-expanded={gifsOpen}
                    aria-label={gifsOpen ? 'Close GIFs' : 'Add a GIF'}
                    className="flex h-12 w-[62px] shrink-0 items-center justify-center rounded-full text-[13.5px] font-extrabold"
                    style={gifsOpen ? { background: '#fff', color: 'var(--navy)' } : glass}
                  >
                    GIF
                  </button>
                </div>
              )}
              {phase === 'error' && error && !permissionError && !retryable ? (
                <button type="button" onClick={closeSheet} className="h-14 w-full rounded-full bg-white text-[14.5px] font-extrabold text-[var(--ink)]">Close</button>
              ) : !permissionError && (
                <div className="flex gap-3">
                  <button type="button" onClick={picked ? () => pickFrom(cameraInputRef) : retake} disabled={checking} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full text-[14.5px] font-bold text-white" style={glass}>
                    {picked ? <Images className="size-[18px]" aria-hidden="true" /> : <RotateCcw className="size-[18px]" aria-hidden="true" />}
                    {picked ? 'Change' : 'Retake'}
                  </button>
                  <button
                    type="button"
                    disabled={comingSoon}
                    onClick={() => {
                      if (onCaptured) {
                        onCaptured({ blob: clip.blob, contentType: clip.contentType, duration: clip.duration, note, gif, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null })
                        return
                      }
                      void post({ blob: clip.blob, contentType: clip.contentType, durationSeconds: clip.duration, caption: note, gif, metricValue: metricValue != null && Number.isFinite(metricValue) && metricValue >= 0 ? metricValue : null })
                    }}
                    className="flex h-14 flex-[1.4] items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-extrabold text-[var(--navy)] disabled:opacity-50"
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

  // No in-app camera (blocked, busy, or a browser without one): a small sheet that still gets the
  // moment posted, with the phone's own camera or the library.
  if (step === 'idle' && !comingSoon) {
    const phone = hasPhoneCamera()
    const steps = blocked ? allowCameraSteps(blocked) : []
    const tiles: SheetTile[] = [
      ...(phone && lockMode !== 'video' ? [{ icon: <Camera strokeWidth={2} />, label: 'Photo', onClick: () => pickFrom(phonePhotoRef), disabled: checking }] : []),
      ...(phone && lockMode !== 'photo' ? [{ icon: <Video strokeWidth={2} />, label: 'Video', onClick: () => pickFrom(phoneVideoRef), disabled: checking }] : []),
      ...(!liveOnly ? [{ icon: <Images strokeWidth={2} />, label: 'Library', onClick: () => pickFrom(cameraInputRef), disabled: checking }] : []),
    ].map((tile, i) => ({ ...tile, solid: i === 0 }))
    const day = todayPact?.day && todayPact.total_days ? slotOf(todayPact.day, todayPact.total_days, Boolean(todayPact.weekly)) : null
    return (
      <Sheet open onClose={closeSheet} label={showSteps ? 'Turn on the camera' : 'Post a moment'}>
        <input ref={cameraInputRef} type="file" accept={libraryAccept(lockMode)} className="sr-only" onChange={onFilePicked} tabIndex={-1} aria-hidden="true" />
        {phoneInputs}
        {showSteps && steps.length > 0 ? (
          <>
            <SheetTitle right={<button type="button" onClick={() => setShowSteps(false)} className="-my-2.5 h-11 shrink-0 px-1 text-[13.5px] font-bold text-[var(--navy)]">Back</button>}>Turn on the camera</SheetTitle>
            <SheetGroup>
              {steps.map((item) => (
                <div key={item.text} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 text-[13.5px] font-semibold">
                  <span className="min-w-0 break-words">{item.text}</span>
                  {item.tap && <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#E8ECF7] px-2.5 text-[13px] font-bold text-[var(--pacts-ink)]">{item.tap}</span>}
                </div>
              ))}
            </SheetGroup>
            <SheetButton onClick={() => void openLiveCamera()}>Done, open the camera</SheetButton>
          </>
        ) : (
          <>
            <PactTicket title={pactTitle || 'Your moment'} left={day} right={todayPact && !todayPact.posted_today ? leftUntil(todayPact.day_ends_at) : null} />
            {notice && (
              <p role="alert" className="rounded-[16px] px-4 py-3 text-[13px] font-semibold" style={{ background: '#FDECEA', color: '#8A1C12' }}>{notice}</p>
            )}
            <SheetTiles tiles={tiles} tall />
            <div className="flex min-h-11 items-center justify-between gap-3 px-1 text-[13px]">
              <span className="text-[var(--muted)]" aria-live="polite">{checking ? 'Getting it ready…' : cameraFail ?? ''}</span>
              {inPageSupported && !checking && (
                <button type="button" onClick={() => (steps.length > 0 ? setShowSteps(true) : void openLiveCamera())} className="-my-1 h-11 shrink-0 font-bold text-[var(--navy)]">
                  {blocked ? 'Turn it on' : cameraFail ? 'Try again' : 'Open the camera'}
                </button>
              )}
            </div>
            {canWrite && <SheetButton tone="quiet" onClick={writeText} disabled={checking}>Post a text instead</SheetButton>}
            {onSkip && <SheetButton tone="quiet" onClick={onSkip}>Start without Day 1</SheetButton>}
          </>
        )}
      </Sheet>
    )
  }

  // Posting isn't switched on yet on this server.
  return (
    <Sheet open onClose={closeSheet} label="Post a moment">
      <SheetTitle sub="Posting opens once it's ready.">{STORIES_COMING_SOON}</SheetTitle>
      <SheetButton tone="quiet" onClick={closeSheet}>Close</SheetButton>
    </Sheet>
  )
}

function isParticipantPermissionError(error: string) {
  const text = error.toLowerCase()
  return text.includes('only pact participants can post stories') || text.includes('only pact members can submit proof')
}
