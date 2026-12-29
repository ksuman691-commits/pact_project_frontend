/**
 * Sharing one day of a pact (claude/circlepact-storytelling-journey-plan.md, Phase 2):
 * - the "Day 12 of 30" card: the photo, the note, one dot per day with this day lit, the name;
 * - "Day 1 vs Day N": the first photo above today's.
 * 1080 x 1920, drawn on the phone. A photo the browser can't read is left out.
 */
import toast from 'react-hot-toast'
import { mark, roundRect } from '@/lib/pactShareCard'
import type { DayState } from '@/lib/pactStory'
import { pactWindow, type Per } from '@/lib/finishRule'
import { slot, slotOf } from '@/lib/pactWhen'

const W = 1080
const H = 1920
const NAVY = '#243B70'
const YELLOW = '#FFD23F'
const RED = '#E5363B'

function loadImage(url: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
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

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
}

function setup() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif'
  return { canvas, ctx, family }
}

function toBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png'))
}

function footer(ctx: CanvasRenderingContext2D, family: string, name: string) {
  mark(ctx, 104, H - 110, 34, false)
  ctx.fillStyle = '#FFFFFF'
  ctx.textBaseline = 'middle'
  ctx.font = `800 40px ${family}`
  ctx.fillText(name, 156, H - 112)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.font = `600 34px ${family}`
  ctx.fillText(window.location.host, W - 80, H - 112)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

export interface DayCardInput {
  photoUrl?: string | null
  day: number
  total: number
  /** A weekly or monthly pact: the picture says that, with one dot per week or month in `states`. */
  per?: Per
  title: string
  note?: string | null
  name: string
  states: DayState[]
  extra?: string | null // "Felt hard · 5.4 km" or "Came back after 2 days"
}

export async function buildDayCard(input: DayCardInput): Promise<Blob> {
  const { canvas, ctx, family } = setup()
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)
  const photoH = 1180
  const photo = input.photoUrl ? await loadImage(input.photoUrl) : null
  if (photo) {
    cover(ctx, photo, 0, 0, W, photoH)
    const fade = ctx.createLinearGradient(0, photoH - 300, 0, photoH)
    fade.addColorStop(0, 'rgba(36,59,112,0)')
    fade.addColorStop(1, NAVY)
    ctx.fillStyle = fade
    ctx.fillRect(0, photoH - 300, W, 300)
  }
  // Day pill over the photo.
  ctx.font = `800 54px ${family}`
  const pill = slotOf(input.day, input.total, input.per ?? false)
  const pw = ctx.measureText(pill).width + 64
  roundRect(ctx, 80, 90, pw, 96, 48)
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.textBaseline = 'middle'
  ctx.fillText(pill, 112, 140)
  ctx.textBaseline = 'alphabetic'

  let y = photo ? photoH - 40 : 420
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `800 64px ${family}`
  for (const line of wrap(ctx, input.title, W - 160, 2)) {
    ctx.fillText(line, 80, y)
    y += 76
  }
  if (input.note) {
    y += 14
    ctx.font = `700 50px ${family}`
    ctx.fillStyle = '#E8EDFA'
    for (const line of wrap(ctx, `“${input.note}”`, W - 160, 3)) {
      ctx.fillText(line, 80, y)
      y += 64
    }
  }
  if (input.extra) {
    y += 10
    ctx.font = `800 40px ${family}`
    const ew = ctx.measureText(input.extra).width + 48
    roundRect(ctx, 80, y - 44, ew, 64, 32)
    ctx.fillStyle = YELLOW
    ctx.fill()
    ctx.fillStyle = '#20232B'
    ctx.fillText(input.extra, 104, y)
    y += 50
  }

  // One dot per day (or week), this one lit.
  const lit = input.per && input.day > 0 ? pactWindow(input.day, input.per) + 1 : input.day
  const n = input.states.length
  const perRow = Math.min(n, 15)
  const gap = 14
  const size = Math.min(48, Math.floor((W - 160 - gap * (perRow - 1)) / perRow))
  const rows = Math.ceil(n / perRow)
  let top = Math.max(y + 30, H - 230 - rows * (size + gap))
  input.states.forEach((state, i) => {
    const cx = 80 + (i % perRow) * (size + gap) + size / 2
    const cy = top + Math.floor(i / perRow) * (size + gap) + size / 2
    ctx.beginPath()
    ctx.arc(cx, cy, size / 2 - 2, 0, Math.PI * 2)
    if (i + 1 === lit) {
      ctx.fillStyle = YELLOW
      ctx.fill()
      ctx.lineWidth = 5
      ctx.strokeStyle = '#FFFFFF'
      ctx.stroke()
    } else if (state === 'moment') {
      ctx.fillStyle = RED
      ctx.fill()
    } else if (state === 'rest') {
      ctx.fillStyle = 'rgba(255,210,63,0.55)'
      ctx.fill()
    } else {
      ctx.lineWidth = 3
      ctx.strokeStyle = state === 'future' || state === 'today' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.55)'
      ctx.stroke()
    }
  })
  top += rows * (size + gap)
  footer(ctx, family, input.name)
  return toBlob(canvas)
}

export interface ThenNowInput {
  firstUrl: string
  nowUrl: string
  day: number
  per?: Per
  title: string
  name: string
}

export async function buildThenNowCard(input: ThenNowInput): Promise<Blob> {
  const { canvas, ctx, family } = setup()
  ctx.fillStyle = '#20232B'
  ctx.fillRect(0, 0, W, H)
  const [first, now] = await Promise.all([loadImage(input.firstUrl), loadImage(input.nowUrl)])
  if (!first || !now) throw new Error('photos')
  const h = 760
  const top = 150
  ;[
    [first, slot(1, input.per ?? false), top],
    [now, slot(input.day, input.per ?? false), top + h + 20],
  ].forEach(([img, label, y]) => {
    ctx.save()
    roundRect(ctx, 40, y as number, W - 80, h, 36)
    ctx.clip()
    cover(ctx, img as HTMLImageElement, 40, y as number, W - 80, h)
    ctx.restore()
    ctx.font = `800 52px ${family}`
    const lw = ctx.measureText(label as string).width + 56
    roundRect(ctx, 76, (y as number) + 36, lw, 88, 44)
    ctx.fillStyle = img === first ? 'rgba(0,0,0,0.55)' : YELLOW
    ctx.fill()
    ctx.fillStyle = img === first ? '#FFFFFF' : '#20232B'
    ctx.textBaseline = 'middle'
    ctx.fillText(label as string, 104, (y as number) + 82)
    ctx.textBaseline = 'alphabetic'
  })
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `800 54px ${family}`
  ctx.fillText(wrap(ctx, input.title, W - 160, 1)[0], 80, 104)
  footer(ctx, family, input.name)
  return toBlob(canvas)
}

/** Share sheet with the picture and link, or save it and copy the link. */
export async function sharePicture(blob: Blob, fileName: string, text: string, link: string) {
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${text} ${link}` })
    } catch {
      // Closed the sheet.
    }
    return
  }
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = fileName
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 2000)
  try {
    await navigator.clipboard?.writeText(link)
    toast.success('Picture saved and link copied')
  } catch {
    toast.success('Picture saved')
  }
}
