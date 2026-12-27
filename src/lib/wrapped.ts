/**
 * CirclePact Wrapped (claude/circlepact-wrapped-plan.md): the year from the person's own moments,
 * the 1080 x 1920 share picture (drawn on the phone), and the ways out of the app: post it as a
 * moment, Instagram Story, the share sheet, or save.
 */
import toast from 'react-hot-toast'
import api from '@/services/api'
import { putStoryVideo } from '@/lib/api/stories'
import { mark, roundRect } from '@/lib/pactShareCard'

export interface WrappedPact {
  id: number
  title: string
  days: number
  start: string
  end: string
  audience: string
  joined: boolean
  verdict: 'kept' | 'ended' | 'going'
  posted: number
  /** One letter per day from the day they started or joined: p posted, r rest, m missed, f still to come. */
  dots: string
}

export interface WrappedPerson {
  id: number
  name: string
  username: string | null
  avatar_url: string | null
  on_fire?: boolean | null
  days: number
  pact_title: string
}

export interface Wrapped {
  year: number
  empty: boolean
  banner: boolean
  name?: string
  first_moment?: string
  days_shown_up?: number
  rest_days?: number
  moments?: number
  /** One letter per day of the year: p posted, r rest, m missed, - no pact. */
  calendar?: string
  pacts?: { total: number; started: number; joined: number; kept: number; items: WrappedPact[] }
  streak?: { days: number; from: string; to: string; pact_title: string | null } | null
  comeback?: { missed: number; month: string; came_back_for: number; comebacks: number } | null
  people?: WrappedPerson[]
  hours?: { by_hour: number[]; kind: 'morning' | 'afternoon' | 'evening' | 'night'; share: number; phrase: string } | null
}

export const wrappedService = {
  get: async (year?: number) => (await api.get('/api/me/wrapped', { params: year ? { year } : {} })).data as Wrapped,
  postMoment: async (blob: Blob, year: number) => {
    const ticket = (await api.post('/api/me/wrapped/upload-url', { content_type: 'image/png', size_bytes: blob.size })).data as { upload_url: string; object_key: string }
    await putStoryVideo(ticket.upload_url, blob, 'image/png', () => undefined)
    return (await api.post('/api/me/wrapped/moment', { object_key: ticket.object_key, year })).data
  },
}

export const KIND_LABEL: Record<string, string> = { morning: 'Morning person', afternoon: 'Afternoon person', evening: 'Evening person', night: 'Night owl' }

export function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const W = 1080
const H = 1920
const NAVY = '#243B70'
const INK = '#20232B'
const YELLOW = '#FFD23F'
const SOFT = '#C9D3F5'
const RESTC = '#8FA2DF'

/** The share picture: own numbers only, never anyone else's name or face. */
export async function buildWrappedCard(data: Wrapped): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  try {
    await document.fonts?.ready
  } catch {
    // Fonts not ready: the system font is fine.
  }
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif'
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)

  mark(ctx, 112, 140, 40, false)
  ctx.fillStyle = '#FFFFFF'
  ctx.textBaseline = 'middle'
  ctx.font = `800 50px ${family}`
  ctx.fillText(`CirclePact · ${data.year}`, 170, 142)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = SOFT
  ctx.font = `700 46px ${family}`
  ctx.fillText(`${data.name || 'I'} showed up on`, 80, 330)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `800 300px ${family}`
  ctx.fillText(String(data.days_shown_up ?? 0), 66, 600)
  ctx.font = `800 72px ${family}`
  ctx.fillText(data.days_shown_up === 1 ? 'day this year' : 'days this year', 80, 700)

  // Two tiles: pacts kept, longest streak.
  const tiles: [string, string][] = [
    [`${data.pacts?.kept ?? 0} of ${data.pacts?.total ?? 0}`, 'pacts kept'],
    [String(data.streak?.days ?? 0), 'days in a row'],
  ]
  tiles.forEach(([big, small], i) => {
    const x = 80 + i * 470
    roundRect(ctx, x, 770, 450, 210, 36)
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `800 92px ${family}`
    ctx.fillText(big, x + 36, 880)
    ctx.fillStyle = SOFT
    ctx.font = `600 40px ${family}`
    ctx.fillText(small, x + 36, 945)
  })

  // The comeback, in yellow, when there is one.
  let y = 1010
  if (data.comeback) {
    roundRect(ctx, 80, y, 920, 150, 36)
    ctx.fillStyle = YELLOW
    ctx.fill()
    ctx.fillStyle = INK
    ctx.font = `800 50px ${family}`
    ctx.fillText(`Missed ${data.comeback.missed} days. Came back for ${data.comeback.came_back_for}.`, 120, y + 92)
    y += 190
  } else {
    y += 20
  }

  // The year: one square per day, 7 rows (weeks run left to right).
  const cal = data.calendar || ''
  const cols = Math.ceil(cal.length / 7)
  const gap = 4
  const size = Math.floor((920 - gap * (cols - 1)) / cols)
  const top = Math.max(y + 40, 1300)
  for (let i = 0; i < cal.length; i++) {
    const c = cal[i]
    ctx.fillStyle = c === 'p' ? YELLOW : c === 'r' ? RESTC : 'rgba(255,255,255,0.13)'
    const col = Math.floor(i / 7)
    const row = i % 7
    roundRect(ctx, 80 + col * (size + gap), top + row * (size + gap), size, size, 3)
    ctx.fill()
  }

  ctx.fillStyle = SOFT
  ctx.font = `600 40px ${family}`
  ctx.fillText('What will you show up for?', 80, 1760)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `800 40px ${family}`
  ctx.fillText(window.location.host, 80, 1820)

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png'))
}

function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 2000)
}

const fileOf = (blob: Blob, year: number) => new File([blob], `circlepact-${year}.png`, { type: 'image/png' })

/** The share sheet with the picture and a link to their public profile; a download where files can't be shared. */
export async function shareWrapped(blob: Blob, year: number, link: string) {
  const file = fileOf(blob, year)
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `My ${year} on CirclePact ${link}` })
    } catch {
      // Closed the sheet.
    }
    return
  }
  download(blob, file.name)
  toast.success('Picture saved')
}

/**
 * Instagram Story from the web: there's no direct way in, so copy the link (for a Link sticker),
 * then open the share sheet with the picture alone (Instagram there offers Story). On a computer,
 * save the picture and say how.
 */
export async function shareToInstagramStory(blob: Blob, year: number, link: string): Promise<'sheet' | 'saved'> {
  try {
    await navigator.clipboard?.writeText(link)
  } catch {
    // No clipboard: the sticker is optional.
  }
  const file = fileOf(blob, year)
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch {
      // Closed the sheet.
    }
    return 'sheet'
  }
  download(blob, file.name)
  return 'saved'
}

export function saveWrapped(blob: Blob, year: number) {
  download(blob, `circlepact-${year}.png`)
}
