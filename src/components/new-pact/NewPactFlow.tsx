'use client'

import { getInitials } from '@/components/Avatar'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Camera, ChevronRight, Globe, Hash, Heart, Lock, MessageCircle, Plus, Search, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import PriceChooser from '@/components/private/PriceChooser'
import { useCreatePact } from '@/hooks/usePactMutations'
import { pactService, pushService } from '@/services/api'
import { enablePushOnThisDevice, notificationPermission, PushNotReadyError, pushSupport } from '@/lib/push'
import { useCircles } from '@/hooks/useCircles'
import { closeThenNavigate, useBackToClose } from '@/hooks/useBackToClose'
import { useMyTipSettings } from '@/hooks/useTips'
import { useFollowers } from '@/hooks/useFollows'
import { useUser } from '@/hooks/useUserQueries'
import { useAuthStore } from '@/store/auth'
import { createStory, putStoryVideo, requestStoryUploadUrl } from '@/lib/api/stories'
import { datesIn, deadlineIn, hashtagsIn, parseSentence, typedTitle, withLength, type Frequency } from '@/lib/pactSentence'
import { occasionService, suggestionService, type OccasionStarter } from '@/services/api'
import { suggestTopicsFrom, cleanTopic } from '@/lib/topics'
import { metricUnit } from '@/lib/pactStory'
import { STORY_MAX_SECONDS } from '@/lib/stories'
import PactLiveBeat from '@/components/celebrations/PactLiveBeat'
import FlowHero, { FlowFooter } from '@/components/flow/FlowHero'
import WithPeople from '@/components/flow/WithPeople'
import HeroMark from '@/components/brand/HeroMark'
import CircleMark from '@/components/brand/CircleMark'
import ConfirmModal from '@/components/ConfirmModal'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import ExtraRow from './ExtraRow'
import PactWriteCard, { PACT_TEXT_MAX } from './PactWriteCard'
import { pactInviteMessage } from '@/lib/inviteMessages'
import { shareUrl } from '@/lib/siteUrl'
import { spanOf, type Per } from '@/lib/finishRule'
import { apiFrequency, lengthOf, perOfFrequency, rhythmOf } from '@/lib/pactRhythm'
import { daysCovered, MAX_AHEAD, sayDate, sayDates } from '@/lib/pactDates'

const INK = '#20232B'
const MUTED = '#5F6572'
const NAVY = '#243B70'
const LINE = '#CDD1D8'
const CARD = '#FFFFFF'
const PAPER = '#FFFFFF'

/**
 * The same three steps as Send a dare (26 Dec 2026): who sees it, what you'll do (written on
 * the card, with its rules on it), then start: the optional extras, and the camera for Day 1.
 */
type Step = 'who' | 'what' | 'start' | 'shoot' | 'live'
const STEP_LABEL = { who: 'Who', what: 'What', start: 'Start' } as const
/** Who sees the pact. Private moments are a separate lock on top of any of these. */
type Audience = 'circle' | 'followers' | 'public'

interface Clip {
  blob: Blob
  contentType: string
  duration: number
  url: string
}

const REMINDER_HOURS: { hour: 9 | 13 | 19; label: string }[] = [
  { hour: 9, label: '9 am' },
  { hour: 13, label: '1 pm' },
  { hour: 19, label: '7 pm' },
]
/** How long a pact runs until they pick or type a length: 30 days, 4 weeks, 3 months. */
const USUAL_DAYS: Record<Frequency, number> = { 'Every day': 30, 'Every week': 28, 'Every month': 90 }

/** A weekly pact runs in whole weeks and a monthly one in whole months, at least two of them. */
function wholeLength(days: number, per: Per): number {
  const span = spanOf(per)
  return per ? Math.min(Math.floor(365 / span), Math.max(2, Math.round(days / span))) * span : days
}

const LAST_AUDIENCE_KEY = 'cp:new-pact-audience'

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

function localToday(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function pill(on: boolean): React.CSSProperties {
  return on
    ? { background: NAVY, color: '#FFFFFF', border: `0.5px solid ${NAVY}` }
    : { background: CARD, color: INK, border: `0.5px solid ${LINE}` }
}

/**
 * New pact in three steps, Who → What → Start, then the camera. Only who and what are asked;
 * the rest has good defaults or is optional, together on the last step.
 */
export default function NewPactFlow({ onExit, initialCircleId = null, initialText = '', sprint = false, first = false, withUserId = null }: { onExit: () => void; initialCircleId?: number | null; initialText?: string | null; /** From a quiet circle's "Start a 7-day sprint": 7 days, and the circle's members are told. */ sprint?: boolean; /** Someone's first pact: suggests 7 days and says it's their first. */ first?: boolean; /** "Start a pact with [Name]": shown on the card, and the live screen's invite goes to them. */ withUserId?: number | null }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const createPact = useCreatePact()
  const circlesQuery = useCircles()
  // One chip per circle, even if the list repeats one (owned and joined).
  const circles = useMemo(() => {
    const seen = new Set<number>()
    return ((circlesQuery.data || []) as any[]).filter((c) => {
      if (c?.id == null || seen.has(Number(c.id))) return false
      seen.add(Number(c.id))
      return true
    })
  }, [circlesQuery.data])
  // Two different circles with the same name get their member count so you can tell them apart.
  const nameCount = useMemo(() => {
    const counts = new Map<string, number>()
    circles.forEach((c) => counts.set(String(c.name).trim().toLowerCase(), (counts.get(String(c.name).trim().toLowerCase()) || 0) + 1))
    return counts
  }, [circles])
  const tips = useMyTipSettings()
  const me = useAuthStore((state) => state.user)
  const followerCount = (((useFollowers(me?.id).data as any)?.data || []) as any[]).length
  const withQuery = useUser(withUserId ?? 0)
  const withUser = (withQuery.data as any)?.data as { full_name?: string; username?: string; avatar_url?: string | null; on_fire?: boolean | null } | undefined
  const withName = withUser ? (withUser.full_name || withUser.username || '').split(' ')[0] : null

  // Someone new has no circle or followers yet, so their promise comes first. From a circle, who is
  // already answered: it opens on What, and Back changes it.
  const order: ('who' | 'what' | 'start')[] = first ? ['what', 'who', 'start'] : ['who', 'what', 'start']
  const [step, setStep] = useState<Step>(first || initialCircleId != null ? 'what' : 'who')
  const at = step === 'who' || step === 'what' || step === 'start' ? order.indexOf(step) : -1
  const [confirmExit, setConfirmExit] = useState(false)
  const [openExtra, setOpenExtra] = useState<'why' | 'topics' | 'reminder' | null>(null)
  const [clip, setClip] = useState<Clip | null>(null)
  const [text, setText] = useState(initialText || '')
  // A length belongs to how often they post: 30 days, 4 weeks and 3 months are different answers.
  const [pickedDays, setPickedDays] = useState<Partial<Record<Frequency, number>>>(sprint || first ? { 'Every day': 7 } : {})
  const [pickedFrequency, setPickedFrequency] = useState<Frequency | null>(null)
  // Nothing is pre-selected: unless opened from a circle, the creator chooses.
  // The last audience used is picked again (not for a first pact), so a regular can go straight on.
  const remembered = (() => {
    if (initialCircleId != null || first || typeof window === 'undefined') return null
    try {
      const raw = JSON.parse(window.localStorage.getItem(LAST_AUDIENCE_KEY) || 'null')
      return raw && ['circle', 'followers', 'public'].includes(raw.audience) ? (raw as { audience: Audience; circleId?: number | null }) : null
    } catch {
      return null
    }
  })()
  const [chosenAudience, setAudience] = useState<Audience | null>(initialCircleId != null ? 'circle' : remembered?.audience === 'circle' && !remembered.circleId ? null : remembered?.audience ?? null)
  const [pickingCircle, setPickingCircle] = useState(false)
  const [circleSearch, setCircleSearch] = useState('')
  const [circleId, setCircleId] = useState<number | null>(initialCircleId ?? (remembered?.audience === 'circle' ? remembered.circleId ?? null : null))
  const [posting, setPosting] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [watchPrice, setWatchPrice] = useState<number | null>(null)
  const [created, setCreated] = useState<{ id: number; title: string; days: number; per: Per } | null>(null)
  // Up to 3 topics in the creator's own words; people find each other by topic (Everyone pacts only).
  const [topics, setTopics] = useState<string[]>([])
  const [topicDraft, setTopicDraft] = useState('')
  // The "why", optional: it opens the pact's story on Day 1 and closes it on the last day.
  const [why, setWhy] = useState('')
  // When it starts, once they've picked. Until then it's the day written in the sentence, else today
  // (an occasion brings its own).
  const [startDate, setStartDate] = useState<string | null>(null)
  // "Do it with me": others can join and run it alongside. On unless they close it.
  const [allowJoins, setAllowJoins] = useState(true)
  // The daily reminder (account-wide hour), offered here when this phone can take push.
  const [reminder, setReminder] = useState<9 | 13 | 19 | 'off' | null>(null)
  const [reminderBusy, setReminderBusy] = useState(false)
  const canPush = typeof window !== 'undefined' && pushSupport() === 'supported'
  const prefs = useQuery({ queryKey: ['push-preferences'], queryFn: async () => (await pushService.getPreferences()).data, enabled: canPush, staleTime: 5 * 60 * 1000, retry: 1 })
  const reminderNow: 9 | 13 | 19 | 'off' | null =
    reminder ?? (prefs.data ? (prefs.data.daily_reminder && notificationPermission() === 'granted' && (prefs.data.devices ?? 0) > 0 ? prefs.data.reminder_hour : 'off') : null)
  // An occasion starter ("What will you show up for in January?"): its dates and topic, the pact is theirs.
  const [occasion, setOccasion] = useState<OccasionStarter | null>(null)
  const occasions = useQuery({ queryKey: ['occasions', 'current'], queryFn: occasionService.current, enabled: !sprint, staleTime: 30 * 60 * 1000, retry: 1 })
  const starter = occasions.data?.[0] ?? null
  // The full-screen "your pact is live" moment plays once, then the share screen is there underneath.
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // While you write, the page ends above the keyboard, so the words and Next stay in view.
  const { inset } = useKeyboardInset(step === 'what')
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    page.current?.scrollTo(0, 0)
  }, [step])

  const audience: Audience | null = chosenAudience
  useBackToClose(pickingCircle, () => setPickingCircle(false))
  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url)
  }, [clip])

  const addTopic = (raw: string) => {
    const topic = cleanTopic(raw)
    setTopicDraft('')
    if (!topic) return
    setTopics((prev) => (prev.includes(topic) || prev.length >= 3 ? prev : [...prev, topic]))
  }

  const today = localToday()
  // "1 Jan to 21 Jan" written in the sentence sets both ends; anything picked on the card wins.
  const written = datesIn(text)
  const wanted = (occasion?.pact_start && occasion.pact_start > today ? occasion.pact_start : null) ?? startDate ?? (written && isoDate(written.start))
  const start = wanted && wanted > today ? wanted : today
  const startsLater = start > today
  const startLabel = new Date(`${start}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const nextMonday = (() => {
    const d = new Date(`${today}T00:00:00`)
    const add = ((8 - d.getDay()) % 7) || 7
    return addDays(today, add)
  })()
  const setReminderHour = async (choice: 9 | 13 | 19 | 'off') => {
    if (reminderBusy) return
    setReminderBusy(true)
    try {
      if (choice === 'off') {
        await pushService.updatePreferences({ daily_reminder: false })
      } else {
        if (notificationPermission() !== 'granted' || (prefs.data?.devices ?? 0) === 0) {
          const ok = await enablePushOnThisDevice()
          if (!ok) {
            toast("Reminders need notifications allowed for CirclePact in your phone's settings.")
            return
          }
        }
        await pushService.updatePreferences({ daily_reminder: true, reminder_hour: choice })
      }
      setReminder(choice)
      void queryClient.invalidateQueries({ queryKey: ['push-preferences'] })
    } catch (error) {
      toast.error(error instanceof PushNotReadyError ? error.message : "Couldn't change the reminder. Try again.")
    } finally {
      setReminderBusy(false)
    }
  }
  const pickStarter = (o: OccasionStarter, example?: string) => {
    setOccasion(o)
    if (o.pact_days) setPickedDays({ 'Every day': o.pact_days, 'Every week': wholeLength(o.pact_days, 'week') })
    if (example) setText(example.charAt(0).toLowerCase() + example.slice(1))
    else window.setTimeout(() => inputRef.current?.focus(), 50)
  }

  // "#buildinpublic" typed in the sentence becomes a hashtag once it's finished (a space after it).
  const changeText = (value: string) => {
    const next = value.slice(0, PACT_TEXT_MAX)
    if (/(^|\s)#[^\s#]{2,}\s/u.test(next)) {
      const { tags, rest } = hashtagsIn(next)
      tags.forEach((t) => addTopic(t))
      setText(rest + (next.endsWith(' ') ? ' ' : ''))
      return
    }
    setText(next)
  }
  // A date to end on, offered when the length says otherwise, counted from the day it starts.
  // "From 5 Jan" is a start, so it isn't offered as an end.
  const endsOn = written ? written.end : deadlineIn(text)?.date
  const deadline = endsOn ? { days: daysCovered(start, isoDate(endsOn)), label: sayDate(isoDate(endsOn)) } : null

  const parsed = parseSentence(text)
  const frequency = pickedFrequency ?? parsed.frequency ?? 'Every day'
  const per = perOfFrequency(frequency)
  // Picked for this rhythm, else typed in the sentence (in whole weeks or months), else a good default.
  const daysFor = (f: Frequency) => pickedDays[f] ?? (written?.days ? wholeLength(written.days, perOfFrequency(f)) : parsed.days ? wholeLength(parsed.days, perOfFrequency(f)) : USUAL_DAYS[f])
  const days = daysFor(frequency)
  const pickDays = (n: number) => {
    setPickedDays((picked) => ({ ...picked, [frequency]: n }))
    // A length typed in the sentence follows the chip, so the title can't say 60 on a 30-day pact.
    setText((t) => withLength(t, n, per))
  }
  // The lengths on offer follow how often they post: days, weeks or months.
  const pickFrequency = (f: Frequency) => {
    setPickedFrequency(f)
    setText((t) => withLength(t, daysFor(f), perOfFrequency(f)))
  }
  const cleanText = text.trim()
  const ready = cleanText.length >= 4
  const lastDate = addDays(start, days - 1)
  // Kept exactly as typed; the length shows on its own chip.
  const title = ready ? typedTitle(cleanText) : ''
  const circle = circles.find((c) => Number(c.id) === circleId)
  // A launch circle (open, run by CirclePact): pacts started there default to
  // Everyone and still sit on the circle's wall, so they also reach suggestions
  // and topic pages. The creator can still pick the circle only or followers.
  const startCircle = initialCircleId != null ? circles.find((c) => Number(c.id) === initialCircleId) : undefined
  const launchCircle = startCircle?.is_official && startCircle.visibility !== 'private' ? startCircle : null
  const launchDefaulted = useRef(false)
  useEffect(() => {
    if (!launchCircle || launchDefaulted.current) return
    launchDefaulted.current = true
    setAudience((current) => (current === 'circle' ? 'public' : current))
  }, [launchCircle])
  const inLaunchCircle = audience === 'public' && launchCircle != null && circleId === Number(launchCircle.id)
  const circleIsPrivate = audience === 'circle' && circle?.visibility === 'private'
  // Selling access needs somewhere for the money to go.
  const needsUpi = locked && Boolean(tips.data) && !tips.data?.enabled
  const needsPrice = locked && watchPrice == null
  const lockHint =
    audience == null
      ? 'Choose who sees it first.'
      : audience === 'circle'
      ? circleIsPrivate
        ? `A premium drop: members of ${circle?.name ?? 'the circle'} pay too. Leave it off and the circle watches free.`
        : 'Circle members pay like anyone. Your followers see it locked and can buy.'
      : audience === 'followers'
        ? 'Followers see it locked in their feed. Anyone with the link can pay to watch.'
        : 'Shows in Discover, locked. Anyone can pay to watch.'

  const post = async (dayOne: Clip | null, dayNote?: { note?: string; gif?: string | null; metricValue?: number | null }) => {
    if (!ready || posting || !audience) return
    const photo = Boolean(dayOne?.contentType.startsWith('image/'))
    const payload = {
      title,
      description: why.trim(),
      category: parsed.category,
      circle_id: audience === 'circle' ? circleId : inLaunchCircle ? Number(launchCircle.id) : null,
      // 'private' on the backend means the creator's followers.
      visibility: audience === 'circle' ? 'circle_only' : audience === 'followers' ? 'private' : 'public',
      media_locked: locked,
      watch_price: locked ? watchPrice : null,
      start_date: start,
      allow_joins: allowJoins,
      duration_days: days,
      verification_method: 'video',
      proof_submission_frequency: apiFrequency(frequency),
      is_milestone: false,
      sprint: sprint && (audience === 'circle' || inLaunchCircle),
      topics: [...new Set([...(occasion ? [occasion.topic] : []), ...topics, ...(cleanTopic(topicDraft) ? [cleanTopic(topicDraft) as string] : [])])].slice(0, 3),
    }
    setPosting('Starting your pact…')
    let pactId: number
    try {
      const response = await createPact.mutateAsync(payload)
      pactId = Number(response?.data?.id)
      if (!pactId) throw new Error('no id')
    } catch {
      setPosting(null)
      setStep('start')
      return
    }

    if (dayOne) {
      try {
        setPosting('Posting Day 1… 0%')
        const onProgress = (fraction: number) => setPosting(`Posting Day 1… ${Math.round(fraction * 100)}%`)
        if (photo) {
          const file = new File([dayOne.blob], dayOne.contentType === 'image/png' ? 'day-1.png' : 'day-1.jpg', { type: dayOne.contentType })
          await pactService.uploadProofFile(pactId, file, 'photo', dayNote?.note?.trim() || undefined, undefined, onProgress, { gif: dayNote?.gif ?? null, metric_value: dayNote?.metricValue ?? null })
        } else {
          const { upload_url, object_key } = await requestStoryUploadUrl(pactId, { content_type: dayOne.contentType, size_bytes: dayOne.blob.size })
          await putStoryVideo(upload_url, dayOne.blob, dayOne.contentType, onProgress)
          await createStory(pactId, {
            object_key,
            duration_seconds: Math.min(STORY_MAX_SECONDS, Math.max(1, Math.round(dayOne.duration))),
            ...(dayNote?.note?.trim() ? { caption: dayNote.note.trim() } : {}),
            ...(dayNote?.gif ? { gif: dayNote.gif } : {}),
            ...(dayNote?.metricValue != null ? { metric_value: dayNote.metricValue } : {}),
          })
        }
      } catch {
        toast("Your pact is live. Day 1 didn't upload, add it from the pact.")
      }
    }

    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['me-today'] }),
      queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
      queryClient.invalidateQueries({ queryKey: ['stories'] }),
      queryClient.invalidateQueries({ queryKey: ['circles'] }),
      queryClient.invalidateQueries({ queryKey: ['feed'] }),
    ])
    if (first) {
      // Their answer to "What do you want to show up for?" shapes their suggestions. Private.
      // Never over an answer they already gave, and their Personalised suggestions choice stays as it is.
      void suggestionService
        .getProfile()
        .then((profile) => (profile.show_up_goal ? undefined : suggestionService.saveProfile({ show_up_goal: cleanText.slice(0, 160), personalised_suggestions: profile.personalised_suggestions })))
        .catch(() => undefined)
    }
    try {
      window.localStorage.setItem(LAST_AUDIENCE_KEY, JSON.stringify({ audience, circleId: audience === 'circle' ? circleId : null }))
    } catch {
      // Private mode: nothing to remember.
    }
    setCreated({ id: pactId, title, days, per })
    setPosting(null)
    setStep('live')
  }

  // Leaving the live screen always lands on the new pact, so it never seems to vanish.
  const openPact = () => {
    if (!created) return onExit()
    const id = created.id
    // As an overlay, closing removes its Back step a tick later, which would cancel a push made now.
    closeThenNavigate(onExit, () => router.push(`/pacts/${id}`))
  }

  const pactUrl = created ? shareUrl(`/pacts/${created.id}`) : ''
  const share = async (kind: 'native' | 'copy') => {
    if (!created) return
    const message = pactInviteMessage({ title: created.title, mine: true, per: created.per })
    if (kind === 'native' && navigator.share) {
      try {
        await navigator.share({ title: created.title, text: message, url: pactUrl })
        return
      } catch {
        // Dismissed; fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(`${message} ${pactUrl}`)
      toast.success('Invite copied. Paste it anywhere.')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  if (step === 'shoot' && !posting) {
    return (
      <StoryCaptureSheet
        isOpen
        autoStart
        pactId={0}
        pactTitle={title || 'New pact · Day 1'}
        notePrompt="Day 1: how does it feel to start?"
        metricUnit={metricUnit(title)}
        onCaptured={(captured) => {
          const next = { blob: captured.blob, contentType: captured.contentType, duration: captured.duration, url: URL.createObjectURL(captured.blob) }
          setClip(next)
          void post(next, { note: captured.note, gif: captured.gif, metricValue: captured.metricValue })
        }}
        // Closing the camera goes back a step; "skip" starts the pact without Day 1.
        onClose={() => setStep('start')}
        onSkip={() => void post(null)}
      />
    )
  }

  const audienceLabel = audience === 'circle' ? String(circle?.name || 'Your circle') : audience === 'followers' ? 'My followers' : audience === 'public' ? 'Everyone' : null
  const audienceMissing = !audience || (audience === 'circle' && circleId == null)
  const blockedReason = audienceMissing ? 'Choose who sees it' : needsUpi ? 'Add your UPI first' : needsPrice ? 'Pick a price' : null

  const next = at >= 0 && at < 2 ? order[at + 1] : null
  const goNext = () => next && setStep(next)
  const nextLabel = next === 'what' ? 'Next: write the pact' : next === 'who' ? 'Next: who sees it' : 'Next: start it'
  const showPeople = withUserId != null && !withQuery.isError
  const requestExit = () => (cleanText && cleanText !== (initialText || '').trim() ? setConfirmExit(true) : onExit())

  // The pact as written, on the last step.
  const card = (
    <div className="rounded-[22px] bg-white px-4 py-3.5 text-[var(--ink)]" style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }} aria-label="Your pact">
      <p className="flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: NAVY }}>
        <CircleMark size={14} />
        I will
        {locked && watchPrice != null && (
          <span key={watchPrice} className="cp-pop-in ml-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12.5px] font-bold text-white" style={{ background: NAVY }}>
            <Lock className="size-3" strokeWidth={2.6} aria-hidden="true" />₹{watchPrice} to watch
          </span>
        )}
      </p>
      <p className={`mt-1 line-clamp-4 text-balance pb-1 font-bold leading-[1.1] tracking-[-0.015em] ${title.length <= 40 ? 'text-[25px]' : 'text-[20px]'}`}>{title}</p>
      <div className="mb-3 mt-2 h-px" style={{ background: `repeating-linear-gradient(90deg, ${LINE} 0 6px, transparent 6px 12px)` }} />
      <div className="flex flex-wrap items-center gap-1.5">
        <span key={frequency} className="cp-pop-in flex h-6 items-center rounded-full px-2 text-[11.5px] font-bold" style={{ background: '#E9EEF8', color: NAVY }}>{rhythmOf(frequency)}</span>
        <span key={`d${days}`} className="cp-pop-in flex h-6 items-center rounded-full px-2 text-[11.5px] font-bold" style={{ background: '#E9EEF8', color: NAVY }}>{lengthOf(days, per)}</span>
        <span key={`${start}${lastDate}`} className="cp-pop-in flex h-6 items-center rounded-full px-2 text-[11.5px] font-bold" style={{ background: '#E9EEF8', color: INK }}>{sayDates(start, lastDate)}</span>
        {[...new Set([...(occasion ? [occasion.topic] : []), ...topics])].slice(0, 3).map((t) => (
          <span key={t} className="cp-pop-in flex h-6 items-center rounded-full px-2 text-[11.5px] font-bold" style={{ background: '#F1F3F6', color: NAVY }}>#{t}</span>
        ))}
        {audienceLabel && (
          <span key={audienceLabel} className="cp-pop-in flex h-6 items-center gap-1 rounded-full px-2 text-[11.5px] font-bold text-white" style={{ background: NAVY }}>
            {audience === 'circle' ? <Users className="size-3" strokeWidth={2.6} /> : audience === 'followers' ? <Heart className="size-3" strokeWidth={2.6} /> : <Globe className="size-3" strokeWidth={2.6} />}
            {audienceLabel}
          </span>
        )}
      </div>
      <div className="-mb-2 mt-1 flex gap-5">
        <button type="button" onClick={() => setStep('what')} className="min-h-11 text-[13px] font-bold underline underline-offset-4" style={{ color: NAVY }}>
          Change the pact
        </button>
        <button type="button" onClick={() => setStep('who')} className="min-h-11 text-[13px] font-bold underline underline-offset-4" style={{ color: NAVY }}>
          Change who sees it
        </button>
      </div>
    </div>
  )

  const primary = 'flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-bold transition active:scale-[0.98]'

  return (
    <div ref={page} className="fixed inset-0 z-[70] flex flex-col overflow-y-auto !transition-none" style={{ background: PAPER, color: INK, ...(step === 'what' && inset ? { bottom: inset, boxShadow: `0 ${inset}px 0 ${PAPER}` } : {}) }}>
      {at >= 0 && (
        <FlowHero
          tone="navy"
          steps={order.map((s) => STEP_LABEL[s])}
          current={at}
          onBack={at > 0 ? () => setStep(order[at - 1]) : undefined}
          onExit={requestExit}
          fill={step === 'what'}
          smallMark={step === 'who' || showPeople}
          people={showPeople && <WithPeople tone="navy" title={(names) => `You and ${names}`} sub="You can tell them once it's live." people={withUser ? [{ ...withUser, id: withUserId as number }] : null} />}
        >
          {step === 'who' ? (
            <div className="mx-auto w-full max-w-md px-1 pb-1">
              <h2 className="text-[26px] font-bold leading-[1.05] tracking-[-0.0175em]">Who sees your pact?</h2>
              <p className="mt-1.5 text-[13.5px] font-medium">A pact is a promise you prove with photos. They see when you show up, and when you don&apos;t.</p>
            </div>
          ) : step === 'what' ? (
            <PactWriteCard
              text={text}
              onText={changeText}
              boxRef={inputRef}
              typing={inset > 0}
              withPeople={showPeople}
              audience={audienceMissing ? null : audienceLabel}
              hint={first ? 'Your first pact. Start small: 7 days is plenty.' : null}
              rules={{ frequency, onFrequency: pickFrequency, days, onDays: pickDays, deadline, start, today, tomorrow: addDays(today, 1), nextMonday, maxStart: addDays(today, MAX_AHEAD), onStart: setStartDate }}
              occasion={occasion ? { topic: occasion.topic, title: occasion.title, when: startsLater ? `starts ${startLabel}` : 'starts today' } : null}
              topics={topics}
              onClearOccasion={() => setOccasion(null)}
              starter={starter}
              onStarter={pickStarter}
            />
          ) : (
            <div className="mx-auto w-full max-w-md">{card}</div>
          )}
        </FlowHero>
      )}

      {step === 'what' && (
        <FlowFooter>
          <button type="button" disabled={!ready} onClick={goNext} className={`${primary} mx-auto max-w-md`} style={ready ? { background: NAVY, color: '#FFFFFF' } : { background: '#E3E6EB', color: '#6B6C72' }}>
            {nextLabel}
          </button>
        </FlowFooter>
      )}

      {step === 'who' && (
        <>
          <div key="who" className="pact-step-enter mx-auto flex w-full max-w-md flex-1 flex-col px-5">
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Who sees it">
              {(
                [
                  {
                    id: 'circle' as Audience,
                    name: 'A circle',
                    desc: circles.length === 0 ? 'You have no circles yet. Make one.' : circle && audience === 'circle' ? String(circle.name || '') : circles.length === 1 ? String(circles[0].name || 'Your circle') : `Choose one of your ${circles.length} circles.`,
                    icon: <Users className="size-5" />,
                  },
                  { id: 'followers' as Audience, name: 'My followers', desc: followerCount > 0 ? `${followerCount.toLocaleString('en-IN')} ${followerCount === 1 ? 'follower sees' : 'followers see'} it in their feed.` : 'Your profile and people who follow you.', icon: <Heart className="size-5" /> },
                  { id: 'public' as Audience, name: 'Everyone', desc: launchCircle && circleId === Number(launchCircle.id) ? `Shows in ${launchCircle.name} and in Discover. Anyone can find it.` : 'Shows in Discover. Anyone can find it.', icon: <Globe className="size-5" /> },
                ]
              ).map((option) => {
                const on = audience === option.id
                const isCircle = option.id === 'circle'
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (isCircle) {
                        if (circles.length === 0) return router.push('/circles/create')
                        setPickingCircle(true)
                        return
                      }
                      setAudience(option.id)
                    }}
                    className="flex min-h-[66px] w-full items-center gap-3 rounded-[18px] px-3.5 py-2.5 text-left transition active:scale-[0.99]"
                    style={{ background: on ? '#FFFFFF' : CARD, boxShadow: on ? `inset 0 0 0 2px ${NAVY}` : `inset 0 0 0 0.75px ${LINE}` }}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full" style={on ? { background: NAVY, color: '#FFFFFF', boxShadow: `0 0 0 0.75px ${INK}` } : { background: '#ECEEF2', color: INK }}>
                      {option.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-bold">{option.name}</span>
                      <span className="mt-px block text-[12.5px] leading-snug" style={{ color: on && isCircle ? NAVY : MUTED, fontWeight: on && isCircle ? 700 : 400 }}>{option.desc}</span>
                    </span>
                    {isCircle && on ? (
                      <span className="flex h-8 shrink-0 items-center rounded-full px-3 text-[12.5px] font-bold" style={{ background: CARD, boxShadow: `inset 0 0 0 0.75px ${LINE}` }}>Change</span>
                    ) : isCircle ? (
                      <ChevronRight className="size-[18px] shrink-0" style={{ color: MUTED }} strokeWidth={2.4} aria-hidden="true" />
                    ) : (
                      <span className="size-[22px] shrink-0 rounded-full" style={on ? { border: `7px solid ${NAVY}` } : { border: '2px solid #9CA2AD' }} />
                    )}
                  </button>
                )
              })}
            </div>

          </div>

          <FlowFooter>
            <button type="button" disabled={audienceMissing} onClick={goNext} className={`${primary} mx-auto max-w-md`} style={audienceMissing ? { background: '#E3E6EB', color: '#6B6C72' } : { background: NAVY, color: '#FFFFFF' }}>
              {audienceMissing ? 'Choose who sees it' : nextLabel}
            </button>
          </FlowFooter>

          {pickingCircle && (
            <div role="dialog" aria-modal="true" aria-label="Choose your circle" className="fixed inset-0 z-[75] flex items-end justify-center">
              <button type="button" aria-label="Close" onClick={() => setPickingCircle(false)} className="absolute inset-0" style={{ background: 'rgba(15,16,20,0.55)' }} />
              <div className="relative flex max-h-[85dvh] min-h-[60dvh] w-full max-w-md flex-col rounded-t-[28px] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3" style={{ background: CARD, color: INK }}>
                <div className="mx-auto mb-1.5 h-[5px] w-10 rounded-full" style={{ background: '#E3E6EB' }} />
                <div className="flex items-center justify-between">
                  <div className="text-[17px] font-bold tracking-[-0.01em]">Choose your circle</div>
                  <button type="button" onClick={() => setPickingCircle(false)} aria-label="Close" className="-mr-2 flex size-11 items-center justify-center">
                    <X className="size-5" />
                  </button>
                </div>
                <label className="mt-1 flex h-[46px] shrink-0 items-center gap-2.5 rounded-full px-4" style={{ background: '#FFFFFF', border: `0.5px solid ${LINE}` }}>
                  <Search className="size-[18px]" style={{ color: MUTED }} aria-hidden="true" />
                  <input value={circleSearch} onChange={(e) => setCircleSearch(e.target.value)} placeholder="Search your circles" aria-label="Search your circles" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#7A7B80]" />
                </label>
                <div className="mt-1.5 min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {(() => {
                    const q = circleSearch.trim().toLowerCase()
                    const matches = circles.filter((c) => !q || String(c.name || '').toLowerCase().includes(q))
                    // Private circles first, public ones below.
                    const groups = [
                      { key: 'private', label: 'Private', icon: <Lock className="size-3" strokeWidth={2.6} aria-hidden="true" />, sub: 'Members only', list: matches.filter((c) => c.visibility === 'private') },
                      { key: 'public', label: 'Public', icon: <Globe className="size-3" strokeWidth={2.6} aria-hidden="true" />, sub: 'Anyone can join', list: matches.filter((c) => c.visibility !== 'private') },
                    ].filter((g) => g.list.length > 0)
                    if (groups.length === 0) return <p className="px-1 py-6 text-center text-[13px]" style={{ color: MUTED }}>No circle by that name.</p>
                    return groups.map((g) => (
                      <div key={g.key} role="group" aria-label={`${g.label.toLowerCase()} circles`}>
                        <div className="flex items-center gap-1.5 px-0.5 pb-0.5 pt-3.5 text-[12.5px] font-bold" style={{ color: MUTED }}>
                          {g.icon}
                          {g.label} · {g.list.length}
                        </div>
                        {g.list.map((c) => {
                          const same = (nameCount.get(String(c.name).trim().toLowerCase()) || 0) > 1
                          const picked = audience === 'circle' && Number(c.id) === circleId
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setCircleId(Number(c.id))
                                setAudience('circle')
                                setPickingCircle(false)
                                setCircleSearch('')
                              }}
                              className="flex min-h-[60px] w-full items-center gap-3 border-b py-1.5 text-left last:border-b-0"
                              style={{ borderColor: '#ECEEF2' }}
                            >
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-full text-[14.5px] font-bold" style={{ background: '#ECEEF2' }}>
                                {getInitials(c.name)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-bold">{String(c.name || '')}</span>
                                <span className="block text-[12.5px]" style={{ color: MUTED }}>{same ? `${c.member_count ?? 0} ${Number(c.member_count ?? 0) === 1 ? 'member' : 'members'}` : g.sub}</span>
                              </span>
                              <span className="size-6 shrink-0 rounded-full" style={picked ? { border: `8px solid ${NAVY}` } : { border: '2px solid #9CA2AD' }} />
                            </button>
                          )
                        })}
                      </div>
                    ))
                  })()}
                </div>
                <Link href="/circles/create" className="mt-2 flex h-[50px] shrink-0 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-bold" style={{ border: `0.5px dashed ${NAVY}`, background: '#F5F7FD', color: NAVY }}>
                  <Plus className="size-4" strokeWidth={2.6} aria-hidden="true" />
                  Create a new circle
                </Link>
              </div>
            </div>
          )}
        </>
      )}

      {step === 'start' && (
        <>
          <div key="start" className="pact-step-enter mx-auto flex w-full max-w-md flex-1 flex-col px-5">
            <h2 className="text-[22px] font-bold leading-[1.1] tracking-[-0.015em]">Ready to start?</h2>
            <p className="mt-1.5 text-[13px]" style={{ color: MUTED }}>These are all optional. Skip them if you like.</p>

            <div className="mt-4 divide-y divide-[var(--line)] overflow-hidden rounded-[22px]" style={{ background: CARD, boxShadow: `inset 0 0 0 0.75px ${LINE}` }}>
              {/* The why opens the pact's story on Day 1 and closes it at the end. */}
              <ExtraRow icon={<MessageCircle className="size-5" />} title="Why it matters" sub={why.trim() || 'Opens your story on Day 1'} open={openExtra === 'why'} onOpen={() => setOpenExtra(openExtra === 'why' ? null : 'why')}>
                {openExtra === 'why' && (
                  <input
                    autoFocus
                    value={why}
                    onChange={(e) => setWhy(e.target.value.slice(0, 140))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setOpenExtra(null)
                    }}
                    placeholder="So I can talk to Paati in Tamil"
                    aria-label="Why it matters"
                    enterKeyHint="done"
                    className="h-12 w-full rounded-[16px] bg-white px-4 text-[16px] shadow-[inset_0_0_0_0.75px_#CDD1D8] outline-none placeholder:text-[#6B7079] focus:shadow-[inset_0_0_0_2px_#243B70] focus-visible:outline-none"
                  />
                )}
              </ExtraRow>

              {/* Hashtags, in their own words. Typing #something on the card works too. */}
              <ExtraRow
                icon={<Hash className="size-5" />}
                title="Hashtags"
                sub={topics.length ? topics.map((t) => `#${t}`).join(' ') : audience === 'public' ? 'So people doing the same find you' : 'Up to 3, shown to people who see this pact'}
                open={openExtra === 'topics'}
                onOpen={() => setOpenExtra(openExtra === 'topics' ? null : 'topics')}
              >
                {openExtra === 'topics' && (
                  <div className="flex flex-wrap gap-1.5">
                    {topics.map((t) => (
                      <button key={t} type="button" onClick={() => setTopics((prev) => prev.filter((x) => x !== t))} aria-label={`Remove #${t}`} className="flex h-11 items-center gap-1 rounded-full px-3.5 text-[13px] font-bold" style={{ background: NAVY, color: '#FFFFFF' }}>
                        #{t} <X className="size-3.5" aria-hidden="true" />
                      </button>
                    ))}
                    {topics.length < 3 &&
                      suggestTopicsFrom(title)
                        .filter((t) => !topics.includes(t))
                        .slice(0, 3)
                        .map((t) => (
                          <button key={t} type="button" onClick={() => addTopic(t)} className="flex h-11 items-center rounded-full px-3.5 text-[13px] font-bold" style={{ background: '#ECEEF2', color: INK }}>
                            + #{t}
                          </button>
                        ))}
                    {topics.length < 3 && (
                      <label className="flex h-12 w-full items-center gap-2 rounded-[16px] bg-white px-4 shadow-[inset_0_0_0_0.75px_#CDD1D8] focus-within:shadow-[inset_0_0_0_2px_#243B70]">
                        <span className="text-[14.5px] font-bold" style={{ color: MUTED }} aria-hidden="true">#</span>
                        <input
                          id="pact-topic"
                          aria-label="Add a hashtag"
                          value={topicDraft}
                          onChange={(e) => setTopicDraft(e.target.value.slice(0, 32))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
                              e.preventDefault()
                              addTopic(topicDraft)
                            }
                          }}
                          onBlur={() => {
                            if (topicDraft) addTopic(topicDraft)
                          }}
                          placeholder="learntamil"
                          enterKeyHint="done"
                          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#6B7079] focus-visible:outline-none"
                        />
                      </label>
                    )}
                  </div>
                )}
              </ExtraRow>

              {/* "Do it with me": others can join and run it alongside. */}
              <ExtraRow icon={<Users className="size-5" />} title="Let people do it with you" sub={allowJoins ? 'Anyone who can see it can join.' : 'Only you. You can open it later.'} on={allowJoins} onToggle={() => setAllowJoins((v) => !v)} />

              {/* The daily reminder, right where the habit starts. One hour for all pacts. */}
              {canPush && (
                <ExtraRow
                  icon={<Bell className="size-5" />}
                  title="Remind me if I forget"
                  sub={reminderNow && reminderNow !== 'off' ? `At ${REMINDER_HOURS.find((h) => h.hour === reminderNow)?.label}, only if you haven't posted` : `${per ? `As the ${per} ends` : 'Once a day'}, only if you haven't posted`}
                  open={openExtra === 'reminder'}
                  onOpen={() => setOpenExtra(openExtra === 'reminder' ? null : 'reminder')}
                >
                  {openExtra === 'reminder' && (
                    <>
                      <div className="flex gap-1.5" role="radiogroup" aria-label="Reminder time">
                        {[...REMINDER_HOURS, { hour: 'off' as const, label: 'Off' }].map((o) => (
                          <button key={String(o.hour)} type="button" role="radio" aria-checked={reminderNow === o.hour} disabled={reminderBusy} onClick={() => void setReminderHour(o.hour)} className="h-11 flex-1 rounded-full text-[13px] font-bold active:scale-95" style={pill(reminderNow === o.hour)}>
                            {o.label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-2 text-[12.5px]" style={{ color: MUTED }}>Same time for all your pacts.</p>
                    </>
                  )}
                </ExtraRow>
              )}

              {/* Paid moments: one row until you want it. */}
              <ExtraRow
                icon="₹"
                title="Paid moments"
                sub={locked ? lockHint : 'People pay to watch, straight to your UPI.'}
                dark={locked}
                on={locked}
                onToggle={() => {
                  if (!locked && watchPrice == null) setWatchPrice(51)
                  setLocked(!locked)
                }}
              >
              {locked && (
                <div>
                  <PriceChooser price={watchPrice} onPrice={setWatchPrice} />
                  {watchPrice != null && (
                    <div className="mt-3 rounded-[14px] px-3.5 py-2.5 text-[12.5px] leading-snug" style={{ background: '#FFFFFF', color: MUTED }}>
                      20 people at ₹{watchPrice} is <b style={{ color: INK }}>₹{(20 * watchPrice).toLocaleString('en-IN')}</b> for one pact.
                    </div>
                  )}
                  {tips.data && !tips.data.enabled ? (
                    <Link href="/profile/tips" className="mt-3 flex min-h-11 items-center rounded-[14px] px-3.5 text-[12.5px] font-bold" style={{ background: '#FFFFFF', border: `0.5px dashed ${NAVY}`, color: NAVY }}>
                      Add your UPI first, so people can pay you
                    </Link>
                  ) : tips.data?.upi_id ? (
                    <div className="mt-3 flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5" style={{ background: '#FFFFFF' }}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px]" style={{ color: MUTED }}>Paid straight to your UPI</span>
                        <span className="mt-px block truncate text-[13px] font-bold">{tips.data.upi_id}</span>
                      </span>
                      <Link href="/profile/tips" className="flex h-[34px] items-center rounded-full px-3 text-[12.5px] font-bold" style={{ background: '#ECEEF2', color: INK }}>Edit</Link>
                    </div>
                  ) : null}
                </div>
              )}
              </ExtraRow>
            </div>
          </div>

          <FlowFooter>
            <div className="mx-auto max-w-md">
              {startsLater && !blockedReason ? (
                <button
                  type="button"
                  onClick={() => void post(null)}
                  disabled={Boolean(posting)}
                  className={primary}
                  style={{ background: NAVY, color: '#FFFFFF' }}
                >
                  Start on {startLabel}
                </button>
              ) : (
              <button
                type="button"
                onClick={() => setStep('shoot')}
                disabled={Boolean(blockedReason) || Boolean(posting)}
                className={primary}
                style={blockedReason ? { background: '#E3E6EB', color: '#6B6C72' } : { background: NAVY, color: '#FFFFFF' }}
              >
                {blockedReason ?? (
                  <>
                    <Camera className="size-5" strokeWidth={2.2} aria-hidden="true" />
                    Shoot Day 1 and start
                  </>
                )}
              </button>
              )}
              {!blockedReason && !startsLater && (
                <button type="button" onClick={() => void post(null)} disabled={Boolean(posting)} className="mt-1 h-11 w-full text-[13px] font-bold underline decoration-2 underline-offset-4" style={{ color: NAVY, textDecorationColor: '#C9D3F2' }}>
                  Start now, add Day 1 later
                </button>
              )}
            </div>
          </FlowFooter>

        </>
      )}

      <ConfirmModal
        isOpen={confirmExit}
        onClose={() => setConfirmExit(false)}
        onConfirm={() => closeThenNavigate(() => setConfirmExit(false), onExit)}
        title="Discard this pact?"
        description="What you've typed will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
      />

      {/* Starting: the same mark as the Pacts page, turning until it's live. */}
      {posting && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-[80] flex flex-col items-center justify-center px-8 text-center text-[var(--ink)]" style={{ background: 'var(--pacts-bg)' }}>
          <HeroMark size={132} color="#DDE5F5" stroke="rgba(23,24,29,0.4)" ringColor="rgba(23,24,29,0.1)" busy />
          <p className="mt-10 text-[22px] font-bold tracking-[-0.015em]">{title}</p>
          <p className="mt-2 text-[13.5px] font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>{posting}</p>
        </div>
      )}

      {step === 'live' && created && (
        <PactLiveBeat
          title={created.title}
          days={created.days}
          per={created.per}
          hasDay1={!!clip}
          subtitle={audience === 'circle' ? circle?.name ?? 'Your circle' : audience === 'followers' ? 'Your followers' : 'Everyone'}
          inviteLabel={withName ? `Tell ${withName}` : audience === 'circle' ? 'Tell your circle' : 'Share your pact'}
          message={pactInviteMessage({ title: created.title, mine: true, per: created.per })}
          onInvite={() => void share('native')}
          onCopy={() => void share('copy')}
          onOpen={openPact}
          pactId={created.id}
          onPickOther={(id) => closeThenNavigate(onExit, () => router.push(`/pacts/${id}`))}
        />
      )}
    </div>
  )
}
