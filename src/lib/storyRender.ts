/**
 * Drawing a pact story (src/lib/storyBeats.ts) on a canvas: the same frames for the
 * player on screen, the video made on the phone (canvas + MediaRecorder) and the
 * picture fallback. Everything is drawn in 1080 x 1920 space and scaled down.
 * A photo or video the browser can't read is left out; no music.
 */
import { mark, roundRect } from '@/lib/pactShareCard'
import { dayDate, FEELINGS, feelingLabel, formatMetric } from '@/lib/pactStory'
import type { Beat } from '@/lib/storyBeats'
import { slot, slotOf, slotShort } from '@/lib/pactWhen'

export const W = 1080
export const H = 1920
const NAVY = '#243B70'
const YELLOW = '#FFD23F'
const RED = '#E5363B'
const INK = '#20232B'
const GREEN = '#15803D'

type Media = HTMLImageElement | HTMLVideoElement
export type Assets = Map<string, Media | null>
export interface Timed {
  beat: Beat
  ms: number
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function loadVideo(url: string) {
  return new Promise<HTMLVideoElement | null>((resolve) => {
    const v = document.createElement('video')
    v.crossOrigin = 'anonymous'
    v.muted = true
    v.playsInline = true
    v.loop = true
    v.preload = 'auto'
    const done = (ok: boolean) => {
      window.clearTimeout(timer)
      resolve(ok ? v : null)
    }
    const timer = window.setTimeout(() => done(false), 8000)
    v.onloadeddata = () => done(true)
    v.onerror = () => done(false)
    v.src = url
  })
}

export async function loadAssets(beats: Beat[], avatars = true): Promise<Assets> {
  const jobs: [string, Promise<Media | null>][] = []
  const seen = new Set<string>()
  const add = (url: string | null | undefined, video = false) => {
    if (!url || seen.has(url)) return
    seen.add(url)
    jobs.push([url, video ? loadVideo(url) : loadImage(url)])
  }
  beats.forEach((b) => {
    if (b.kind === 'day') add(b.url, b.video)
    if (b.kind === 'circle' && avatars) b.people.forEach((p) => add(p.avatarUrl))
  })
  const out: Assets = new Map()
  const results = await Promise.all(jobs.map(([, p]) => p))
  jobs.forEach(([url], i) => out.set(url, results[i]))
  return out
}

function size(m: Media) {
  return m instanceof HTMLVideoElement ? { w: m.videoWidth, h: m.videoHeight } : { w: m.naturalWidth, h: m.naturalHeight }
}

function cover(ctx: CanvasRenderingContext2D, m: Media, x: number, y: number, w: number, h: number, zoom = 1) {
  const s = size(m)
  if (!s.w || !s.h) return
  const scale = Math.max(w / s.w, h / s.h) * zoom
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(m, (s.w - sw) / 2, (s.h - sh) / 2, sw, sh, x, y, w, h)
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s+\S*$/, '')}…`
    return kept
  }
  return lines
}

function lines(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, maxLines: number, lineHeight: number) {
  for (const line of wrap(ctx, text, maxWidth, maxLines)) {
    ctx.fillText(line, x, y)
    y += lineHeight
  }
  return y
}

function pill(ctx: CanvasRenderingContext2D, family: string, text: string, x: number, y: number, bg: string, fg: string, px = 40) {
  ctx.font = `800 ${px}px ${family}`
  const w = ctx.measureText(text).width + px * 1.2
  const h = px * 1.7
  roundRect(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + px * 0.6, y + h / 2 + 2)
  ctx.textBaseline = 'alphabetic'
  return w
}

function bigMark(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(W - 120, 260, 420, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(W - 120, 260, 300, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function footer(ctx: CanvasRenderingContext2D, family: string, light = true) {
  mark(ctx, 104, H - 110, 30, false)
  ctx.fillStyle = light ? 'rgba(255,255,255,0.8)' : 'rgba(23,24,29,0.7)'
  ctx.textBaseline = 'middle'
  ctx.font = `700 34px ${family}`
  ctx.fillText(typeof window !== 'undefined' ? window.location.host : 'circlepact', 150, H - 110)
  ctx.textBaseline = 'alphabetic'
}

const ease = (p: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3)

/** One dot per day: posted red, rest yellow, missed hollow, still to come faint. */
function dots(ctx: CanvasRenderingContext2D, states: string[], x: number, y: number, width: number, upto: number, light = true) {
  const n = states.length
  const perRow = n <= 35 ? 7 : n <= 60 ? 10 : 15
  const gap = perRow === 7 ? 22 : 14
  const d = Math.min(80, Math.floor((width - gap * (perRow - 1)) / perRow))
  states.forEach((state, i) => {
    if (i >= upto) return
    const cx = x + (i % perRow) * (d + gap) + d / 2
    const cy = y + Math.floor(i / perRow) * (d + gap) + d / 2
    ctx.beginPath()
    ctx.arc(cx, cy, d / 2 - 2, 0, Math.PI * 2)
    if (state === 'moment') {
      ctx.fillStyle = light ? '#FFFFFF' : RED
      ctx.fill()
      if (light) {
        ctx.strokeStyle = RED
        ctx.lineWidth = d * 0.11
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(cx - d * 0.2, cy + d * 0.01)
        ctx.lineTo(cx - d * 0.05, cy + d * 0.16)
        ctx.lineTo(cx + d * 0.22, cy - d * 0.14)
        ctx.stroke()
      }
    } else if (state === 'rest') {
      ctx.fillStyle = YELLOW
      ctx.fill()
    } else {
      ctx.lineWidth = 4
      ctx.strokeStyle = state === 'missed' ? (light ? 'rgba(255,255,255,0.6)' : 'rgba(23,24,29,0.5)') : light ? 'rgba(255,255,255,0.22)' : 'rgba(23,24,29,0.2)'
      ctx.stroke()
    }
  })
  return Math.ceil(n / perRow) * (d + gap)
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function drawBeat(ctx: CanvasRenderingContext2D, family: string, beat: Beat, p: number, assets: Assets) {
  ctx.globalAlpha = 1
  ctx.textAlign = 'left'
  switch (beat.kind) {
    case 'title': {
      ctx.fillStyle = NAVY
      ctx.fillRect(0, 0, W, H)
      bigMark(ctx, 'rgba(255,255,255,0.12)')
      ctx.fillStyle = YELLOW
      ctx.font = `800 40px ${family}`
      ctx.fillText(`${beat.total}-DAY PACT${beat.dates ? ` · ${beat.dates}` : ''}`.toUpperCase(), 80, 640)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = `800 108px ${family}`
      let y = lines(ctx, beat.title, 80, 780, W - 160, 4, 118)
      if (beat.why) {
        ctx.globalAlpha = ease((p - 0.2) * 3)
        ctx.font = `700 52px ${family}`
        ctx.fillStyle = '#D4DBFA'
        y = lines(ctx, `“${beat.why}”`, 80, y + 50, W - 160, 4, 68)
        ctx.globalAlpha = 1
      }
      ctx.font = `800 44px ${family}`
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(`${beat.name}’s story`, 80, H - 230)
      footer(ctx, family)
      return
    }
    case 'chapter': {
      ctx.fillStyle = YELLOW
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = INK
      ctx.font = `800 170px ${family}`
      const slide = (1 - ease(p * 2.5)) * 80
      ctx.fillText(beat.label, 80 + slide, 900)
      ctx.font = `800 54px ${family}`
      // A weekly pact's line says "1 posted" or "missed"; days out of seven would read as a bad week.
      ctx.fillText(beat.weekly ? beat.line.split(' · ').slice(1).join(' · ') : `${beat.posted} of ${beat.length} days`, 80, 1000)
      footer(ctx, family, false)
      return
    }
    case 'day': {
      ctx.fillStyle = NAVY
      ctx.fillRect(0, 0, W, H)
      const media = beat.url ? assets.get(beat.url) : null
      if (media) {
        cover(ctx, media, 0, 0, W, H, 1 + 0.06 * p)
        const fade = ctx.createLinearGradient(0, H * 0.45, 0, H)
        fade.addColorStop(0, 'rgba(18,19,26,0)')
        fade.addColorStop(1, 'rgba(18,19,26,0.85)')
        ctx.fillStyle = fade
        ctx.fillRect(0, 0, W, H)
      } else {
        bigMark(ctx, 'rgba(255,255,255,0.1)')
        ctx.fillStyle = '#FFFFFF'
        ctx.font = `800 260px ${family}`
        ctx.fillText(slotShort(beat.day, Boolean(beat.weekly)).slice(beat.weekly ? 0 : 1), 80, 760)
      }
      const pw = pill(ctx, family, slotOf(beat.day, beat.total, Boolean(beat.weekly)), 80, 110, 'rgba(0,0,0,0.5)', '#FFFFFF', 44)
      ctx.font = `700 38px ${family}`
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(dayDate(beat.date), 80 + pw + 24, 172)
      let y = H - 300
      const chips: [string, string, string][] = []
      if (beat.feeling) chips.push([`Felt ${feelingLabel(beat.feeling)?.toLowerCase()}`, FEELINGS.find((f) => f.value === beat.feeling)?.color || NAVY, '#FFFFFF'])
      if (beat.metric != null) chips.push([formatMetric(beat.metric, beat.unit), '#FFFFFF', INK])
      const noteLines = beat.note ? (ctx.font = `800 64px ${family}`, wrap(ctx, `“${beat.note}”`, W - 160, 4)) : []
      y -= noteLines.length * 78 + (chips.length ? 110 : 0) + (beat.milestone ? 110 : 0)
      if (beat.milestone) {
        pill(ctx, family, beat.milestone, 80, y, YELLOW, INK, 40)
        y += 110
      }
      if (noteLines.length) {
        ctx.font = `800 64px ${family}`
        ctx.fillStyle = '#FFFFFF'
        ctx.globalAlpha = ease(p * 3)
        y += 60
        noteLines.forEach((l) => {
          ctx.fillText(l, 80, y)
          y += 78
        })
        ctx.globalAlpha = 1
        y -= 20
      }
      if (chips.length) {
        let x = 80
        chips.forEach(([text, bg, fg]) => {
          x += pill(ctx, family, text, x, y + 10, bg, fg, 38) + 16
        })
      }
      footer(ctx, family)
      return
    }
    case 'quiet': {
      ctx.fillStyle = INK
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,255,255,0.6)'
      ctx.font = `800 40px ${family}`
      const rests = beat.days.filter((d) => d.state === 'rest').length
      const missed = beat.days.length - rests
      ctx.fillText([missed ? `${missed} missed` : '', rests ? `${rests} rest` : ''].filter(Boolean).join(' · ').toUpperCase(), 80, 360)
      // The days flash in one after another.
      const shown = Math.max(1, Math.ceil(ease(p * 1.4) * beat.days.length))
      let y = 480
      beat.days.slice(0, 6).forEach((d, i) => {
        if (i >= shown) return
        ctx.globalAlpha = i === shown - 1 ? ease((p * 1.4 * beat.days.length - i) * 1.5) : 0.55
        ctx.beginPath()
        ctx.arc(110, y - 22, 26, 0, Math.PI * 2)
        if (d.state === 'rest') {
          ctx.fillStyle = YELLOW
          ctx.fill()
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.7)'
          ctx.lineWidth = 5
          ctx.stroke()
        }
        ctx.fillStyle = '#FFFFFF'
        ctx.font = `800 64px ${family}`
        ctx.fillText(slot(d.day, Boolean(beat.weekly)), 170, y)
        const dw = ctx.measureText(slot(d.day, Boolean(beat.weekly))).width
        ctx.fillStyle = d.state === 'rest' ? YELLOW : 'rgba(255,255,255,0.6)'
        ctx.font = `800 40px ${family}`
        ctx.fillText(d.state === 'rest' ? 'Rest' : 'Missed', 170 + dw + 28, y)
        y += 30
        if (d.note) {
          ctx.fillStyle = '#E8EDFA'
          ctx.font = `700 46px ${family}`
          y = lines(ctx, `“${d.note}”`, 170, y + 40, W - 250, 2, 58)
        }
        y += 70
      })
      ctx.globalAlpha = 1
      if (beat.days.length > 6) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)'
        ctx.font = `700 40px ${family}`
        ctx.fillText(`+${beat.days.length - 6} more`, 170, y)
      }
      footer(ctx, family)
      return
    }
    case 'comeback': {
      ctx.fillStyle = RED
      ctx.fillRect(0, 0, W, H)
      bigMark(ctx, 'rgba(255,255,255,0.16)')
      const grow = 0.9 + 0.1 * ease(p * 2)
      ctx.save()
      ctx.translate(80, 900)
      ctx.scale(grow, grow)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = `800 150px ${family}`
      ctx.fillText('Came back.', 0, 0)
      ctx.restore()
      ctx.fillStyle = '#FFFFFF'
      ctx.font = `800 58px ${family}`
      ctx.fillText(`${slot(beat.day, Boolean(beat.weekly))}, after ${beat.missed} ${beat.weekly ? 'week' : 'day'}${beat.missed === 1 ? '' : 's'} away`, 80, 1020)
      footer(ctx, family)
      return
    }
    case 'verdict': {
      ctx.fillStyle = beat.ended && beat.kept ? GREEN : NAVY
      ctx.fillRect(0, 0, W, H)
      bigMark(ctx, 'rgba(255,255,255,0.14)')
      pill(ctx, family, beat.ended ? (beat.kept ? 'Completed' : 'Not completed') : 'So far', 80, 300, '#FFFFFF', beat.ended && beat.kept ? GREEN : beat.ended ? '#B42318' : NAVY, 44)
      const count = Math.round(beat.counted * ease(p * 1.6))
      ctx.fillStyle = '#FFFFFF'
      ctx.font = `800 260px ${family}`
      ctx.fillText(String(count), 70, 640)
      const cw = ctx.measureText(String(beat.counted)).width
      ctx.font = `800 64px ${family}`
      ctx.fillText(`of ${beat.total} ${beat.total === 1 ? beat.unit : `${beat.unit}s`}`, 70 + cw + 30, 640)
      if (beat.needed) {
        ctx.fillStyle = '#D4DBFA'
        ctx.font = `700 42px ${family}`
        ctx.fillText(`${beat.needed} needed`, 80, 720)
      }
      dots(ctx, beat.states, 80, 820, W - 160, Math.ceil(beat.states.length * ease(p * 1.3)))
      footer(ctx, family)
      return
    }
    case 'circle': {
      ctx.fillStyle = NAVY
      ctx.fillRect(0, 0, W, H)
      bigMark(ctx, 'rgba(255,255,255,0.12)')
      ctx.fillStyle = '#FFFFFF'
      ctx.font = `800 96px ${family}`
      let y = lines(ctx, beat.people.length ? 'Who was there' : 'Thanks for watching', 80, 620, W - 160, 2, 108)
      const r = 70
      beat.people.slice(0, 8).forEach((person, i) => {
        const cx = 80 + r + (i % 4) * (r * 2 + 40)
        const cy = y + 60 + r + Math.floor(i / 4) * (r * 2 + 90)
        ctx.globalAlpha = ease((p * 3 - i * 0.2) * 2)
        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fillStyle = YELLOW
        ctx.fill()
        const img = person.avatarUrl ? assets.get(person.avatarUrl) : null
        if (img) {
          ctx.clip()
          cover(ctx, img, cx - r, cy - r, r * 2, r * 2)
        } else {
          ctx.fillStyle = INK
          ctx.font = `800 54px ${family}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(initials(person.name), cx, cy + 2)
        }
        ctx.restore()
        ctx.fillStyle = '#FFFFFF'
        ctx.font = `700 32px ${family}`
        ctx.textAlign = 'center'
        ctx.fillText(person.name.split(' ')[0].slice(0, 10), cx, cy + r + 46)
        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'
      })
      ctx.globalAlpha = 1
      if (beat.people.length) y += 60 + Math.ceil(Math.min(8, beat.people.length) / 4) * (r * 2 + 90)
      if (beat.comments) {
        ctx.fillStyle = '#D4DBFA'
        ctx.font = `700 46px ${family}`
        ctx.fillText(`${beat.comments} ${beat.comments === 1 ? 'comment' : 'comments'} along the way`, 80, y + 80)
      }
      footer(ctx, family)
      return
    }
  }
}

/** The beat on screen at `t` ms, and how far into it (0..1). */
export function beatAt(timeline: Timed[], t: number): { index: number; p: number } {
  let start = 0
  for (let i = 0; i < timeline.length; i++) {
    const end = start + timeline[i].ms
    if (t < end) return { index: i, p: (t - start) / timeline[i].ms }
    start = end
  }
  return { index: timeline.length - 1, p: 1 }
}

export function timelineMs(timeline: Timed[]) {
  return timeline.reduce((s, b) => s + b.ms, 0)
}

/** Keep the right video playing and every other one paused. */
export function syncVideos(timeline: Timed[], index: number, assets: Assets, playing: boolean) {
  const beat = timeline[index]?.beat
  const active = beat?.kind === 'day' && beat.video && beat.url ? assets.get(beat.url) : null
  assets.forEach((m) => {
    if (!(m instanceof HTMLVideoElement)) return
    if (m === active && playing) {
      if (m.paused) void m.play().catch(() => undefined)
    } else if (!m.paused) m.pause()
  })
}

/** The whole frame: the beat, a thin progress bar at the top and a quick fade between beats. */
export function drawFrame(ctx: CanvasRenderingContext2D, family: string, timeline: Timed[], t: number, assets: Assets, bar = true) {
  const { index, p } = beatAt(timeline, t)
  const item = timeline[index]
  if (!item) return index
  ctx.save()
  ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0)
  drawBeat(ctx, family, item.beat, p, assets)
  const into = p * item.ms
  if (index > 0 && into < 160) {
    ctx.globalAlpha = 1 - into / 160
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, W, H)
    ctx.globalAlpha = 1
  }
  if (bar) {
    const total = timelineMs(timeline)
    roundRect(ctx, 40, 40, W - 80, 10, 5)
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.fill()
    roundRect(ctx, 40, 40, Math.max(10, (W - 80) * Math.min(1, t / total)), 10, 5)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
  }
  ctx.restore()
  return index
}

export function canvasFamily() {
  return (typeof document !== 'undefined' && getComputedStyle(document.body).fontFamily) || 'system-ui, sans-serif'
}

const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']

export function canRecord(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return false
  const canvas = document.createElement('canvas')
  if (typeof canvas.captureStream !== 'function') return false
  return TYPES.some((t) => MediaRecorder.isTypeSupported?.(t))
}

/**
 * Plays the story onto a hidden 720 x 1280 canvas and records it (real time, so a
 * 30 s video takes 30 s). Throws when the phone can't record or a photo blocks it.
 */
export async function recordStory(timeline: Timed[], assets: Assets, onProgress: (p: number) => void, signal?: AbortSignal): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 1280
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  const family = canvasFamily()
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported?.(t))
  if (!mimeType) throw new Error('recorder')
  drawFrame(ctx, family, timeline, 0, assets, false)
  const stream = canvas.captureStream(30)
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  const total = timelineMs(timeline)
  return new Promise<Blob>((resolve, reject) => {
    let stopped = false
    const finish = () => {
      if (stopped) return
      stopped = true
      syncVideos(timeline, -1, assets, false)
      if (recorder.state !== 'inactive') recorder.stop()
    }
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      if (signal?.aborted) return reject(new DOMException('Stopped', 'AbortError'))
      const blob = new Blob(chunks, { type: mimeType.split(';')[0] })
      if (!blob.size) return reject(new Error('empty'))
      resolve(blob)
    }
    recorder.onerror = () => {
      finish()
      reject(new Error('recorder'))
    }
    signal?.addEventListener('abort', finish)
    const started = performance.now()
    recorder.start(250)
    const tick = () => {
      if (stopped) return
      const t = performance.now() - started
      try {
        const index = drawFrame(ctx, family, timeline, Math.min(t, total - 1), assets, false)
        syncVideos(timeline, index, assets, true)
      } catch (err) {
        finish()
        reject(err)
        return
      }
      onProgress(Math.min(1, t / total))
      if (t >= total) finish()
      else window.setTimeout(tick, 1000 / 30)
    }
    tick()
  })
}

/** The picture fallback: the title, up to three days with photos, and the verdict. */
export async function storyPictures(timeline: Timed[], assets: Assets): Promise<Blob[]> {
  const family = canvasFamily()
  const beats = timeline.map((t) => t.beat)
  const pick = [
    beats.find((b) => b.kind === 'title'),
    ...beats.filter((b) => b.kind === 'day' && b.url && !b.video).slice(0, 3),
    beats.find((b) => b.kind === 'verdict'),
  ].filter(Boolean) as Beat[]
  const out: Blob[] = []
  for (const beat of pick) {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    drawBeat(ctx, family, beat, 1, assets)
    try {
      out.push(await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('picture'))), 'image/png')))
    } catch {
      // A photo that blocks the canvas: leave that picture out.
    }
  }
  return out
}
