'use client'

import Avatar from '@/components/Avatar'
import ProfileLink from '@/components/ProfileLink'
import { daysSinceEnded, endedLabel, endedOnDate } from '@/lib/pactEnded'
import Image from 'next/image'
import Link from 'next/link'
import PactChatButton from '@/components/chat/PactChatButton'
import ShowedUpLine from '@/components/occasions/ShowedUpLine'
import AutoPlayVideo from '@/components/media/AutoPlayVideo'
import { cleanTitle } from '@/lib/titleCase'
import Panel from '@/components/ui/Panel'
import { daysLeftInWeek, rhythmFinish } from '@/lib/pactRhythm'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Download, Flag, Globe, Heart, Image as ImageIcon, Lock, MessageCircle, Pencil, Play, Plus, Repeat, RotateCcw, Share, Share2, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import LockedMedia from '@/components/private/LockedMedia'
import WatchersSheet from '@/components/private/WatchersSheet'
import { useWatchers } from '@/hooks/usePactAccess'
import { joinRequestService, suggestionService } from '@/services/api'
import LikeButton from '@/components/LikeButton'
import TipButton from '@/components/tips/TipButton'
import { useMyTipSettings } from '@/hooks/useTips'
import { useSmartBack } from '@/hooks/useSmartBack'
import { pactLocalToday, resolvePactCompletionViewState } from '@/lib/pactCompletionState'
import { PactAudienceLine, PactAudienceSheet, PactPeopleLine, useAudience } from '@/components/pacts/PactAudience'
import PostDayCard from '@/components/pacts/PostDayCard'
import PostChoices, { type PostStart } from '@/components/pacts/PostChoices'
import PactWeekStrip from '@/components/pacts/PactWeekStrip'
import PactOwnerMenu from '@/components/pacts/PactOwnerMenu'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import MomentViewer from '@/components/MomentViewer'
import EditNoteSheet, { type NoteTarget } from '@/components/stories/EditNoteSheet'
import { MarkProgress } from '@/components/brand/CircleMark'
import type { ViewerMoment } from '@/components/MomentViewer'
import type { PactDayStripEntry } from '@/types'
import { pactInviteMessage } from '@/lib/inviteMessages'
import { dayMarks, sharePactCard, type DayMark } from '@/lib/pactShareCard'
import { chapterOf, chapters, dayDate, storyDays, type StoryDay } from '@/lib/pactStory'
import PactDaysSheet from '@/components/pacts/PactDaysSheet'
import DayNoteSheet from '@/components/pacts/DayNoteSheet'
import DayShareSheet from '@/components/pacts/DayShareSheet'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import StoryVideoSheet from '@/components/story/StoryVideoSheet'
import type { StoryInput } from '@/lib/storyBeats'
import BodyPortal from '@/components/BodyPortal'
import { feelingLabel, formatMetric } from '@/lib/pactStory'
import { startsWhen } from '@/lib/startsWhen'
import TextPostCard, { TextPostSlide, useTextPostActions } from '@/components/pacts/TextPost'
import { textsOf, usePactTexts, writerFirstName, type PactText } from '@/lib/api/pactTexts'
import PhotoPager, { type PagerSlide } from '@/components/pacts/PhotoPager'
import PhotoTalk from '@/components/pacts/PhotoTalk'
import { postedAgo } from '@/lib/stories'
import MomentGif from '@/components/MomentGif'
import { dayNoteService } from '@/lib/api/dayNotes'
import { metricUnit } from '@/lib/pactStory'
import { finishLineFor, finishRule, isWeeklyPact, pactWeek, unitWord, withWeeklyRest, type FinishRule } from '@/lib/finishRule'
import { DayLine, EmptyDay, JumpChips, ShowedUpRow } from '@/components/pacts/StoryDayParts'
import { useQuery } from '@tanstack/react-query'
import { socialService } from '@/services/api'
import { queryKeys } from '@/lib/queryKeys'
import { MARK_PATH, MARK_RED } from '@/lib/circleMark'
import { shareUrl } from '@/lib/siteUrl'
import { slot, slotOf, weekTiles } from '@/lib/pactWhen'

type Moment = ViewerMoment & { userId?: number | string }

type Props = {
  pact: any
  moments: Moment[]
  /** The moments are still on their way: show the full-screen frame, not the empty-pact card. */
  momentsLoading?: boolean
  participants: any[]
  progress: { completed: number; total: number; missed: number } | null
  isEnded: boolean
  onInvite: () => void
  onAddMoment: (start: PostStart) => void
  onRestart: () => void
  onShareRecap: () => void
  /** day: the day on screen, so a new comment belongs to it and its comments come first. */
  /** photo: the one on screen, whose comments to open (all: start on the whole pact's). */
  onComment: (aboveViewer?: boolean, day?: number | null, photo?: { id: number; kind?: 'text'; count: number; label: string; all?: boolean } | null) => void
  viewerId?: number | string
  isParticipant: boolean
  canJoin: boolean
  joinBlockReason?: string | null
  isJoining?: boolean
  onJoin: () => void
  onStartOwnVersion: () => void
}

function SafePhoto({ src, alt = '', className = '', onShape }: { src: string; alt?: string; className?: string; /** Tells whether the photo is taller than wide. */ onShape?: (tall: boolean) => void }) {
  const [failed, setFailed] = useState(false)
  return failed ? (
    <span aria-hidden="true" className={`block bg-[var(--paper)] ${className}`} />
  ) : (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      onError={() => setFailed(true)}
      onLoad={(event) => onShape?.(event.currentTarget.naturalHeight >= event.currentTarget.naturalWidth)}
      className={className}
    />
  )
}

const SOFT_TEXT = '#5F6572'

/** One day of an ended pact: posted (tick), rest day (yellow) or missed (hollow). */
function DayDot({ kind }: { kind: DayMark }) {
  if (kind === 'posted')
    return (
      <span className="flex aspect-square w-full items-center justify-center rounded-full bg-white" style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }}>
        <svg viewBox="0 0 24 24" className="w-[58%]" aria-hidden="true">
          <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke={MARK_RED} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  if (kind === 'rest') return <span className="aspect-square w-full rounded-full bg-[var(--dare)]" style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }} />
  return <span className="aspect-square w-full rounded-full" style={{ boxShadow: 'inset 0 0 0 0.75px rgba(23,24,29,0.4)' }} />
}

/**
 * An ended pact's result, drawn like its share card: the verdict pill, the
 * count, one dot per day, and the moments themselves as the way into the recap.
 */
function EndedResult({
  kept,
  endedText,
  rule,
  total,
  posted,
  rests,
  needed,
  days,
  moments,
  mine,
  onPhotos,
  onVideo,
}: {
  kept: boolean
  endedText: string
  rule: FinishRule
  total: number
  posted: number
  rests: number
  needed: number | null
  days: DayMark[] | null
  moments: Moment[]
  /** Your own result, on a pact you joined. */
  mine: FinishRule | null
  onPhotos: (() => void) | null
  /** The creator's own posts as a video, to keep or share. */
  onVideo: (() => void) | null
}) {
  const thumbs = moments.filter((m) => m.url).slice(-3)
  // A week per row up to 4 weeks; longer pacts use smaller dots so the photos bar still fits.
  const cols = total <= 28 ? 7 : total <= 60 ? 10 : 15
  const parts = [rule.unit === 'week' ? `${posted} ${posted === 1 ? 'day' : 'days'} posted` : `${posted} posted`, rests ? `${rests} rest ${rests === 1 ? 'day' : 'days'}` : null, needed ? `${needed} ${rule.unit === 'week' ? `${unitWord(needed, 'week')} ` : ''}needed` : null].filter(Boolean)
  return (
    <div className="relative z-10 flex flex-1 flex-col overflow-hidden px-5 pb-5 pt-5 text-[var(--ink)]" style={{ background: kept ? '#E9EEF8' : 'var(--pacts-bg)' }}>
      {/* The mark, big and cropped, like the page tops. */}
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute -right-20 -top-24 size-[300px]" aria-hidden="true">
        <path d={MARK_PATH} fill="none" stroke="rgba(23,24,29,0.1)" strokeWidth="0.6" />
      </svg>

      <div className="relative flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <span
          className="flex h-8 items-center rounded-full px-3.5 text-[12.5px] font-extrabold text-[var(--ink)]"
          style={kept ? { background: '#FFFFFF', color: '#243B70', boxShadow: '0 0 0 0.75px var(--edge-btn)' } : { background: '#FDECEA', color: '#B42318', boxShadow: '0 0 0 0.75px var(--edge-btn)' }}
        >
          {kept ? 'Completed' : 'Not completed'}
        </span>
        <span className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-extrabold" style={{ background: 'rgba(255,255,255,0.6)', boxShadow: 'inset 0 0 0 0.75px rgba(23,24,29,0.4)' }}>
          <Flag className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
          {endedText}
        </span>
      </div>

      <div className="relative mt-4 flex items-baseline gap-2">
        <span className="text-[49px] font-extrabold leading-[0.9] tracking-[-0.025em]">{Math.min(rule.total, rule.done)}</span>
        <span className="text-[16px] font-bold tracking-[-0.005em]">of {rule.total} {unitWord(rule.total, rule.unit)}</span>
      </div>
      <p className="relative mt-1.5 text-[12.5px] font-semibold" style={{ color: SOFT_TEXT }}>{parts.join(' · ')}</p>
      {mine && (
        <p className="relative mt-1.5 text-[13.5px] font-extrabold">
          {mine.done >= mine.needed ? 'You completed yours' : 'You didn’t complete yours'} · {Math.min(mine.total, mine.done)} of {mine.total} {unitWord(mine.total, mine.unit)}
        </p>
      )}

      {days && (
        <div
          className="relative mt-4 grid"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: cols === 7 ? 7 : 5, maxWidth: cols === 7 ? 300 : 330 }}
          aria-label={`${posted} of ${total} days posted`}
        >
          {days.slice(0, 120).map((kind, i) => (
            <DayDot key={i} kind={kind} />
          ))}
        </div>
      )}

      <div className="flex-1" />

      {onPhotos && (
        <button
          type="button"
          onClick={onPhotos}
          className="relative mt-4 flex h-[60px] w-full items-center gap-3 rounded-[18px] bg-white pl-2.5 pr-2 text-left text-[var(--ink)] transition active:scale-[0.99]"
          style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }}
        >
          <span className="flex shrink-0 pl-1" aria-hidden="true">
            {thumbs.map((m, i) => (
              <span
                key={m.id}
                className="relative -ml-2.5 size-10 overflow-hidden rounded-[11px] bg-[var(--navy)] first:ml-0 max-[350px]:[&:not(:first-child)]:hidden"
                style={{ boxShadow: '0 0 0 2px #FFFFFF, 0 0 0 3.5px #20232B', zIndex: i }}
              >
                {m.type === 'video' ? (
                  <Play className="absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 fill-white text-white" />
                ) : (
                  <SafePhoto src={m.url as string} alt="" className="size-full object-cover" />
                )}
              </span>
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-extrabold leading-tight">See the photos</span>
            <span className="block text-[12px] font-semibold text-[var(--muted)]">
              {total} days{moments.length ? ` · ${moments.length} ${moments.length === 1 ? 'moment' : 'moments'}` : ''}
            </span>
          </span>
          <ChevronRight className="mr-1 size-5 shrink-0 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      {onVideo && (
        <button type="button" onClick={onVideo} className="relative mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-[18px] bg-white text-[13.5px] font-extrabold text-[var(--ink)] transition active:scale-[0.99]" style={{ boxShadow: '0 0 0 0.75px var(--edge-btn)' }}>
          <Download className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
          Save as video
        </button>
      )}
    </div>
  )
}

/** Day 0 in the day strip: photos from before the start, ahead of Day 1. */
function dayZeroTile(moment: Moment) {
  const video = moment.type === 'video'
  return { day: 0, date: '', has_moment: true, is_rest: false, type: video ? 'video' : 'photo', video_url: video ? moment.url : null, thumbnail_url: video ? null : moment.url } as PactDayStripEntry & { video_url?: string | null }
}

export default function PactMomentsDetail({
  pact,
  moments,
  momentsLoading = false,
  participants,
  progress,
  isEnded,
  onInvite,
  onAddMoment,
  onRestart,
  onShareRecap,
  onComment,
  viewerId,
  isParticipant,
  canJoin,
  joinBlockReason,
  isJoining = false,
  onJoin,
  onStartOwnVersion,
}: Props) {
  const smartBack = useSmartBack('/feed')
  const [activeIndex, setActiveIndex] = useState(0)
  // ?day=12 opens the pact on that day (a shared day link).
  const [selectedDay, setSelectedDay] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null
    const value = new URLSearchParams(window.location.search).get('day')
    const raw = Number(value)
    return value && Number.isInteger(raw) && raw >= 0 ? raw : null
  })
  // A feed card opens the pact with ?moment=ID: start on that photo, the one that was tapped.
  const [selectedMomentId, setSelectedMomentId] = useState<number | string | null>(() => {
    if (typeof window === 'undefined') return null
    const raw = Number(new URLSearchParams(window.location.search).get('moment'))
    return Number.isFinite(raw) && raw > 0 ? raw : null
  })
  // Words posted without a photo. Swiped with the photos; one that's picked is on screen instead of a photo.
  const [selectedTextId, setSelectedTextId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null
    const raw = Number(new URLSearchParams(window.location.search).get('text'))
    return Number.isInteger(raw) && raw > 0 ? raw : null
  })
  const textsQuery = usePactTexts(Number(pact?.id), Boolean(pact?.id) && !(Boolean(pact?.media_locked) && pact?.can_view_media === false))
  const texts = useMemo(() => textsQuery.data ?? textsOf(pact), [textsQuery.data, pact])
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (!url.searchParams.has('moment') && !url.searchParams.has('text')) return
    url.searchParams.delete('moment')
    url.searchParams.delete('text')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }, [])
  // Press and hold the photo to hide everything on it (like Instagram Stories); let go to bring it back.
  const [chromeHidden, setChromeHidden] = useState(false)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const holdStart = useRef<{ x: number; y: number } | null>(null)
  const heldRef = useRef(false)
  const endHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = null
    holdStart.current = null
    setChromeHidden(false)
  }
  const [viewerOpen, setViewerOpen] = useState(false)
  const [watchingRecap, setWatchingRecap] = useState(false)
  const stripRef = useRef<HTMLDivElement>(null)
  const selectedTileRef = useRef<HTMLButtonElement>(null)
  const fallbackCompleted = progress?.completed || 0
  const completionView = resolvePactCompletionViewState(pact, new Date(), fallbackCompleted)
  const completionLooksSuccessful = completionView === 'completed' || completionView === 'provisional_completed'
  const presentationEnded = completionView !== null
  const visualDayEnded = presentationEnded || isEnded
  // The backend strip only knows the creator's moments. Fill days from the
  // moments list we are already showing, so a member's own moment (or anyone's)
  // gets a real thumbnail instead of an empty tile.
  const weeklyPact = isWeeklyPact(pact)
  const filledStrip = Array.isArray(pact?.day_strip)
    ? (pact.day_strip as (PactDayStripEntry & { video_url?: string | null })[]).map((entry) => {
        if (entry.has_moment) return entry
        const match = moments.find((m) => m.day === entry.day && m.url)
        if (!match) return entry
        const isVideo = match.type === 'video'
        return { ...entry, has_moment: true, type: isVideo ? 'video' : 'photo', video_url: isVideo ? match.url : null, thumbnail_url: isVideo ? null : match.url } as PactDayStripEntry & { video_url?: string | null }
      })
    : null
  const total = Math.max(1, Number(filledStrip ? pact?.duration_days ?? progress?.total ?? 7 : progress?.total ?? 7))
  // Rest days (one per pact week) count toward finishing, like posted days.
  const restDays = Array.isArray(pact?.rest_days) ? pact.rest_days.length : 0
  const completed = Math.min(total, Number(pact?.days_completed ?? fallbackCompleted) + restDays)
  const missed = progress?.missed || 0
  const localToday = (() => {
    try {
      return pactLocalToday(pact)
    } catch {
      return new Date().toISOString().slice(0, 10)
    }
  })()
  const strip = filledStrip && weeklyPact ? withWeeklyRest(filledStrip, localToday, visualDayEnded) : filledStrip
  // What finishing takes and how much is done: days, or weeks on an "Every week" pact.
  const rule = finishRule(pact, { fallbackPosted: fallbackCompleted })
  const currentDay = strip && pact?.start_date
    ? Math.min(total, Math.max(1, Math.floor((Date.parse(`${localToday}T00:00:00Z`) - Date.parse(`${pact.start_date}T00:00:00Z`)) / 86400000) + 1))
    : Math.min(total, completed + missed + 1)
  const day = presentationEnded ? total : currentDay
  // "tomorrow" or "1 Jan" until the pact starts: there is no Day 1 to talk about yet.
  const starts = visualDayEnded ? null : startsWhen(pact)
  const percent = total ? Math.round((completed / total) * 100) : 0
  const daysLeft = Math.max(0, total - currentDay)
  const dayLabel = presentationEnded ? 'Ended' : daysLeft === 0 ? 'Last day' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to go`
  const recapMoments = [...moments].sort((left, right) => {
    const leftDay = left.day ?? 0
    const rightDay = right.day ?? 0
    if (leftDay !== rightDay) return leftDay - rightDay
    return new Date(left.uploadedAt || 0).getTime() - new Date(right.uploadedAt || 0).getTime()
  })
  const displayMoments = completionLooksSuccessful && watchingRecap ? recapMoments : moments
  const orderedMoments = useMemo(() => [...moments].sort((a, b) => (a.day ?? 0) - (b.day ?? 0) || new Date(a.uploadedAt || 0).getTime() - new Date(b.uploadedAt || 0).getTime()), [moments])
  const hasMoments = displayMoments.length > 0
  // Opened on a tapped photo: its day is the selected day until another is picked.
  const linkedMoment = selectedDay == null && selectedMomentId != null ? moments.find((moment) => moment.id === selectedMomentId) : undefined
  // An "Every week" pact is walked week by week: any day of a week stands for that week, which opens
  // on its first post, else on today, else on its first day.
  const weekDay = (day: number) => {
    if (!weeklyPact || day <= 0 || moments.some((m) => m.day === day)) return day
    const week = pactWeek(day)
    const first = moments.reduce<number | null>((min, m) => (m.day != null && m.day > 0 && pactWeek(m.day) === week && (min == null || m.day < min) ? m.day : min), null)
    return first ?? (!visualDayEnded && pactWeek(currentDay) === week ? currentDay : week * 7 + 1)
  }
  /** Same day, or the same week on an "Every week" pact. */
  const sameSlot = (a: number | null | undefined, b: number) => a != null && (weeklyPact && a > 0 && b > 0 ? pactWeek(a) === pactWeek(b) : a === b)
  const pickedText = selectedTextId != null ? texts.find((post) => post.id === selectedTextId) : undefined
  const effectiveDay = weekDay(Math.min(total, selectedDay ?? pickedText?.day_number ?? linkedMoment?.day ?? currentDay))
  // A day opens on its first moment, so swiping forward goes through it in order.
  const dayMoment = (displayMoments === moments ? orderedMoments : displayMoments).find((moment) => moment.day === effectiveDay)
  const recapMode = displayMoments !== moments
  // Day 0: photos posted before the pact started. They can be opened but never count.
  const dayZero = orderedMoments.filter((moment) => moment.day === 0)
  const firstDay = dayZero.length > 0 || texts.some((post) => post.day_number === 0) ? 0 : 1
  // Once someone picks a day, that day is what's on screen, even with no moment on it
  // (missed, rest, still to come): every day opens. Before that, the page opens on a moment.
  const pickedEmptyDay = selectedDay != null && !recapMode && !dayMoment
  // A day without a photo shows the first thing someone wrote on it, if they did.
  // Nothing picked yet: the page opens on whatever was posted last, so a text newer than every photo leads, like on the card.
  const newestText = selectedDay == null && selectedMomentId == null && !presentationEnded && texts[0] && moments.every((m) => (Date.parse(m.uploadedAt || '') || 0) <= Date.parse(texts[0].created_at)) ? texts[0] : undefined
  const shownText = recapMode ? undefined : pickedText ?? newestText ?? (pickedEmptyDay ? [...texts].reverse().find((post) => sameSlot(post.day_number, effectiveDay)) : undefined)
  const current: Moment | undefined = pickedEmptyDay || shownText
    ? undefined
    : (selectedDay != null && !recapMode
        ? orderedMoments.find((moment) => moment.id === selectedMomentId && moment.day === effectiveDay) || dayMoment
        : displayMoments.find((moment) => moment.id === selectedMomentId) || dayMoment || displayMoments[activeIndex] || displayMoments[0])
  // The day on screen: the moment's day, or the empty day that was picked.
  const shownDay = current?.day ?? shownText?.day_number ?? effectiveDay
  // Every moment of the day on screen, oldest first; the dots on the card follow these.
  const currentDayMoments = current?.day != null ? orderedMoments.filter((moment) => sameSlot(moment.day, current.day as number)) : []
  const positionInDay = Math.max(0, currentDayMoments.findIndex((moment) => moment.id === current?.id))
  const momentsPerDay = useMemo(() => {
    const counts = new Map<number, number>()
    moments.forEach((moment) => {
      if (moment.day != null) counts.set(moment.day, (counts.get(moment.day) || 0) + 1)
    })
    return counts
  }, [moments])
  // The story of the pact, day by day (milestones, chapters), worked out from the strip.
  const story: StoryDay[] = useMemo(() => (strip ? storyDays(strip, localToday, visualDayEnded, weeklyPact) : []), [strip, localToday, visualDayEnded, weeklyPact])
  const chapterList = useMemo(() => chapters(story), [story])
  const storyDay = story[shownDay - 1]
  const pactCreatorId = pact?.creator_id ?? null
  const [daysOpen, setDaysOpen] = useState(false)
  // The picture on screen is a tall one (a phone video, a screenshot).
  const [tall, setTall] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [editingNote, setEditingNote] = useState<NoteTarget | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  // Press and hold the strip, then slide: the picture follows the day under your finger.
  const [scrub, setScrub] = useState<{ day: number; x: number; top: number } | null>(null)
  const goToDayRef = useRef<(day: number) => void>(() => undefined)
  // Notes on days with no moment, from everyone doing the pact.
  const dayNotes = useQuery({
    queryKey: ['pacts', Number(pact?.id), 'day-notes'],
    queryFn: () => dayNoteService.list(Number(pact?.id)),
    enabled: Boolean(pact?.id) && !(Boolean(pact?.media_locked) && pact?.can_view_media === false),
    staleTime: 60_000,
  })
  const myNote = (dayNotes.data ?? []).find((n) => sameSlot(n.day_number, shownDay) && String(n.user_id) === String(viewerId))?.text ?? null
  const pactName = pact?.title
  const unit = useMemo(() => metricUnit(pactName), [pactName])
  // The creator's feeling and number per day (their story), for the All days charts and Day 1 vs today.
  const perDay = useMemo(() => {
    const feelings: (number | null)[] = Array.from({ length: total }, () => null)
    const metrics: (number | null)[] = Array.from({ length: total }, () => null)
    orderedMoments.forEach((m) => {
      if (m.day == null || m.day < 1 || m.day > total) return
      if (pactCreatorId != null && String(m.userId) !== String(pactCreatorId)) return
      if (m.feeling != null && feelings[m.day - 1] == null) feelings[m.day - 1] = m.feeling
      if (m.metric != null) metrics[m.day - 1] = Math.max(metrics[m.day - 1] ?? 0, m.metric)
    })
    return { feelings, metrics }
  }, [orderedMoments, total, pactCreatorId])
  // "Most talked about": the day with the most comments.
  const commentDays = useQuery({
    queryKey: [...queryKeys.pacts.comments(Number(pact?.id)), 'days'],
    queryFn: () => socialService.getCommentDays(Number(pact?.id)),
    enabled: Boolean(pact?.id) && Number(pact?.comment_count ?? 0) > 0 && pact?.can_view_moments !== false,
    staleTime: 60_000,
  })
  const bestDay = useMemo(() => {
    const rows = (commentDays.data ?? []).filter((r: any) => r.day_number != null && r.count >= 2)
    if (!rows.length) return null
    return rows.reduce((a: any, b: any) => (b.count > a.count ? b : a)).day_number as number
  }, [commentDays.data])
  // Group pacts: who posted on the day on screen, out of everyone doing it.
  const showedUpOnDay = useMemo(() => {
    const ids = new Set<string>()
    if (pactCreatorId != null) ids.add(String(pactCreatorId))
    ;(participants || []).forEach((p: any) => {
      const id = p?.id ?? p?.user_id
      if (id != null) ids.add(String(id))
    })
    const people: { id: string; name: string; avatarUrl?: string | null; momentId: number | string }[] = []
    orderedMoments.forEach((m) => {
      if (!sameSlot(m.day, shownDay) || m.userId == null || people.some((p) => p.id === String(m.userId))) return
      people.push({ id: String(m.userId), name: m.authorName || m.username || 'Someone', avatarUrl: m.avatarUrl, momentId: m.id })
      ids.add(String(m.userId))
    })
    return { people, members: ids.size }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedMoments, shownDay, participants, pactCreatorId, weeklyPact])
  // "Day 9 · Tue 17 Nov" over the picture for a moment whenever the day changes.
  const [flash, setFlash] = useState<{ day: number; key: number } | null>(null)
  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), 900)
    return () => window.clearTimeout(timer)
  }, [flash])
  const goToDay = (target: number, momentId: number | string | null = null) => {
    const day = weekDay(Math.max(firstDay, Math.min(total, target)))
    const first = momentId ?? orderedMoments.find((moment) => moment.day === day)?.id ?? null
    setReach((r) => Math.max(r, day))
    setSelectedDay(day)
    setSelectedTextId(null)
    setSelectedMomentId(first)
    const index = first != null ? displayMoments.findIndex((moment) => moment.id === first) : -1
    if (index >= 0) setActiveIndex(index)
    if (day !== shownDay || recapMode) setFlash({ day, key: Date.now() })
  }
  // Recap: every moment in order. Otherwise a tap moves through the day's moments and, at
  // either end of the day, on to the next or previous day; a swipe always changes the day.
  const stepMoment = (delta: number) => {
    if (!recapMode) {
      // The next slide, photo or text, exactly as a swipe would.
      const at = slides.findIndex((slide) => slide.key === activeKey)
      const next = at >= 0 ? slides[at + delta] : undefined
      if (next) return onSlide(next)
    }
    if (recapMode) {
      if (!current) return
      const index = orderedMoments.findIndex((moment) => moment.id === current.id)
      const next = orderedMoments[index + delta]
      if (!next) return
      setSelectedMomentId(next.id)
      if (next.day != null) setSelectedDay(next.day)
      return
    }
    const inDay = orderedMoments.filter((moment) => sameSlot(moment.day, shownDay))
    const at = current ? inDay.findIndex((moment) => moment.id === current.id) : -1
    const next = at >= 0 ? inDay[at + delta] : undefined
    if (next) {
      setSelectedDay(next.day ?? shownDay)
      setSelectedMomentId(next.id)
      return
    }
    stepDay(delta)
  }
  const stepDay = (delta: number) => {
    if (recapMode) return stepMoment(delta)
    // The next week, from any day of this one (Day 0 sits before week 1).
    const target = weeklyPact ? (shownDay <= 0 ? (delta > 0 ? 1 : -1) : pactWeek(shownDay) + delta < 0 ? 0 : (pactWeek(shownDay) + delta) * 7 + 1) : shownDay + delta
    if (target < firstDay || target > total) return
    goToDay(target)
  }
  goToDayRef.current = (target: number) => {
    const day = weekDay(target)
    const first = orderedMoments.find((moment) => moment.day === day)?.id ?? null
    setReach((r) => Math.max(r, day))
    setSelectedDay(day)
    setSelectedTextId(null)
    setSelectedMomentId(first)
  }
  useEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    let timer: number | null = null
    let scrubbing = false
    let startX = 0
    let startY = 0
    let last = 0
    const dayAt = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y)?.closest('[data-day]') as HTMLElement | null
      return el ? Number(el.dataset.day) : null
    }
    const show = (x: number, y: number) => {
      const day = dayAt(x, y)
      if (day == null) return
      const box = strip.getBoundingClientRect()
      setScrub({ day, x: Math.max(70, Math.min(window.innerWidth - 70, x)), top: box.top })
      if (day !== last) {
        last = day
        goToDayRef.current(day)
        try {
          navigator.vibrate?.(6)
        } catch {
          // No vibration.
        }
      }
    }
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      startX = t.clientX
      startY = t.clientY
      timer = window.setTimeout(() => {
        scrubbing = true
        show(startX, startY)
      }, 280)
    }
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (scrubbing) {
        e.preventDefault()
        show(t.clientX, startY)
      } else if (timer && (Math.abs(t.clientX - startX) > 8 || Math.abs(t.clientY - startY) > 8)) {
        window.clearTimeout(timer)
        timer = null
      }
    }
    const onEnd = (e: TouchEvent) => {
      if (timer) window.clearTimeout(timer)
      timer = null
      if (scrubbing) {
        e.preventDefault() // no click on the tile under the finger
        scrubbing = false
        last = 0
        setScrub(null)
      }
    }
    strip.addEventListener('touchstart', onStart, { passive: true })
    strip.addEventListener('touchmove', onMove, { passive: false })
    strip.addEventListener('touchend', onEnd)
    strip.addEventListener('touchcancel', onEnd)
    return () => {
      strip.removeEventListener('touchstart', onStart)
      strip.removeEventListener('touchmove', onMove)
      strip.removeEventListener('touchend', onEnd)
      strip.removeEventListener('touchcancel', onEnd)
      if (timer) window.clearTimeout(timer)
    }
  }, [strip])
  // Keep ?day= in the address so a copied link opens on the same day.
  useEffect(() => {
    if (typeof window === 'undefined' || selectedDay == null) return
    const url = new URL(window.location.href)
    if (url.searchParams.get('day') === String(shownDay)) return
    url.searchParams.set('day', String(shownDay))
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }, [selectedDay, shownDay])
  const swipeRef = useRef<{ x: number; y: number; at: number } | null>(null)
  const lastSwipeAt = useRef(0)
  // The furthest day opened so far: a day still to come joins the pager once it's picked in the strip.
  const [reach, setReach] = useState(0)
  // "Today", "Yesterday" or "3 days ago" for a moment; null when it has no day.
  const agoOf = (moment: Moment | undefined) => {
    if (moment?.day == null) return null
    // Day 0 can be any day before the start: say the date, not a count from Day 1.
    if (moment.day === 0) {
      const at = new Date(moment.uploadedAt || '')
      if (Number.isNaN(at.getTime()) || at.toDateString() === new Date().toDateString()) return 'Today'
      return at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    }
    const diff = currentDay - moment.day
    return diff <= 0 ? 'Today' : diff === 1 ? 'Yesterday' : `${diff} days ago`
  }
  const momentAgo = agoOf(current)
  const caption = current?.description || (current?.day != null && current.day !== currentDay && momentAgo !== 'Today' ? (momentAgo === 'Yesterday' ? "Yesterday's moment" : `Moment from ${momentAgo}`) : "Today's moment")
  // On the photo, after the name: the time when it's today's, otherwise how long ago.
  const whenOf = (moment: Moment, short = false) => {
    const ago = agoOf(moment)
    const at = moment.uploadedAt ? new Date(moment.uploadedAt) : null
    const time = at && !Number.isNaN(at.getTime()) ? at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase() : null
    if (ago === 'Today' || !ago) return time ? (short ? time : `Today · ${time}`) : 'Today'
    return ago
  }
  const momentWhen = current ? whenOf(current) : ''
  // Sharing a day: never for locked pacts; in circle pacts only your own moments (no one else's face leaves the circle).
  const mineOnScreen = current != null && viewerId != null && String(current.userId) === String(viewerId)
  const dayShareable = Boolean(current?.url) && current?.type !== 'video' && !pact?.media_locked && (pact?.visibility !== 'circle_only' || mineOnScreen)
  const dayLink = pact?.id != null ? shareUrl(`/pacts/${pact.id}?day=${shownDay}`) : ''
  const dayCard = dayShareable && current
    ? {
        photoUrl: current.url,
        day: shownDay,
        total,
        weekly: weeklyPact,
        title: cleanTitle(pact?.title),
        note: current.description || null,
        name: current.authorName || current.username || '',
        states: weeklyPact ? weekTiles(story).map((w) => w.state) : story.map((d) => d.state),
        extra:
          storyDay?.comebackAfter != null
            ? `Came back after ${storyDay.comebackAfter} ${unitWord(storyDay.comebackAfter, rule.unit)}`
            : [feelingLabel(current.feeling) ? `Felt ${feelingLabel(current.feeling)?.toLowerCase()}` : null, current.metric != null ? formatMetric(current.metric, unit) : null].filter(Boolean).join(' · ') || null,
      }
    : null
  // Day 1 vs today: the same person's first photo and this one, from Day 7.
  const firstOfAuthor = current ? orderedMoments.find((m) => sameSlot(m.day, 1) && String(m.userId) === String(current.userId) && m.type !== 'video' && m.url) : undefined
  const thenNow =
    dayShareable && current?.url && (weeklyPact ? shownDay > 7 : shownDay >= 7) && firstOfAuthor?.url
      ? { weekly: weeklyPact, firstUrl: firstOfAuthor.url, nowUrl: current.url, day: shownDay, title: cleanTitle(pact?.title), name: current.authorName || current.username || '' }
      : null

  const sharePact = async () => {
    const url = pact?.id != null ? shareUrl(`/pacts/${pact.id}`) : ''
    const title = cleanTitle(pact?.title)
    const message = pactInviteMessage({ title, mine: isCreatorView, day: starts ? null : currentDay, totalDays: total, weekly: weeklyPact, creatorName })
    try {
      if (navigator.share) {
        await navigator.share({ title, text: message, url })
        // A send: the strongest signal for suggestions (only counts if it was suggested to them).
        if (pact?.id != null) void suggestionService.event(Number(pact.id), 'send')
        return
      }
    } catch (error: any) {
      if (error?.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(`${message} ${url}`)
      if (pact?.id != null) void suggestionService.event(Number(pact.id), 'send')
      toast.success('Invite copied. Paste it anywhere.')
    } catch {
      toast.error('Could not copy the link')
    }
  }
  const postedToday = moments.some((m) => m.day === (starts ? 0 : currentDay) && viewerId != null && String(m.userId ?? '') === String(viewerId))
  // An "Every week" pact is done for the week after one post; more are welcome but not asked for.
  const postedThisWeek = weeklyPact && !starts && moments.some((m) => m.day != null && m.day > 0 && pactWeek(m.day) === pactWeek(currentDay) && viewerId != null && String(m.userId ?? '') === String(viewerId))
  // No made-up emoji in front of titles; old pacts that typed one keep it.
  const showModernStrip = strip !== null
  const requiredDays = Number(pact?.days_required || 0)
  const isMoments75 = pact?.completion_rule === 'moments_75' && requiredDays > 0
  const joinMessage: Record<string, string> = {
    unauthenticated: 'Sign in to join this pact',
    creator: 'You created this pact',
    already_joined: 'You are already in this pact',
    not_active: 'Joining is closed',
    full: 'This pact is full',
    request_required: 'This pact is private. The creator picks who joins.',
    circle_join_required: 'Join the circle to do this pact with them.',
  }
  // Someone outside an open circle sees its pacts but not their moments: send them to the circle.
  const needsCircleJoin = joinBlockReason === 'circle_join_required' && pact?.circle_id != null
  const circleName = String(pact?.circle_name || 'the circle')

  const creatorId = pact?.creator_id ?? null
  const isCreatorView = viewerId != null && creatorId != null && String(viewerId) === String(creatorId)
  const creatorName = String(pact?.creator_full_name || pact?.creator_username || 'the creator')
  const [makingCard, setMakingCard] = useState(false)
  const shareCard = async () => {
    if (makingCard || !pact) return
    setMakingCard(true)
    try {
      const rests = Array.isArray(pact.rest_days) ? pact.rest_days.length : 0
      await sharePactCard({
        pactId: Number(pact.id),
        title: cleanTitle(pact.title),
        name: creatorName.split(' ')[0],
        kept: completionLooksSuccessful,
        daysPosted: Number(pact.days_completed ?? fallbackCompleted),
        restDays: rests,
        rule: isMoments75 ? rule : { ...rule, needed: rule.total },
        totalDays: total,
        circleName: pact.circle_name ?? null,
        days: dayMarks(pact),
      })
    } catch (err: any) {
      if (err?.name !== 'AbortError') toast.error("Couldn't make the picture. Try again.")
    } finally {
      setMakingCard(false)
    }
  }
  // Red when the pact wasn't completed (try it again); outlined after a completed one.
  const againButton = (
    <button
      type="button"
      onClick={onRestart}
      className="flex h-12 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-extrabold"
      style={completionLooksSuccessful ? { color: 'var(--navy)', boxShadow: 'inset 0 0 0 2px var(--navy)' } : { background: '#D92D20', color: '#FFFFFF', boxShadow: '0 6px 14px -6px rgba(217,45,32,0.6)' }}
    >
      <RotateCcw className="size-[17px]" strokeWidth={2.6} />
      Go again
    </button>
  )
  // One Share for an ended pact: its creator shares the picture with the link in one go;
  // anyone else shares the link.
  const shareButton = (
    <button
      type="button"
      onClick={() => (isCreatorView ? void shareCard() : onShareRecap())}
      disabled={makingCard}
      className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-5 text-[13px] font-extrabold text-white disabled:opacity-60"
      style={{ background: completionLooksSuccessful ? '#243B70' : 'var(--navy)' }}
    >
      <Share2 className="size-5" />
      {makingCard ? 'Making your card…' : 'Share'}
    </button>
  )
  const myTips = useMyTipSettings(isCreatorView)
  const showTurnOnTips = isCreatorView && myTips.data != null && !myTips.data.enabled
  // Private pact tier: the server already stripped the media; show the ask instead.
  const lockedForMe = Boolean(pact?.media_locked) && pact?.can_view_media === false
  // A finished pact's photos open full screen, from the first one or from the day tapped.
  const hasPhotos = orderedMoments.some((m) => m.url) && !lockedForMe && pact?.can_view_moments !== false
  // Save as video: the creator's own posts, once the pact has ended or from Day 8. There is no story
  // to play in the app any more (owner, 29 Dec 2026); the video is only made to keep or share.
  const [videoOpen, setVideoOpen] = useState(false)
  const canSaveVideo = isCreatorView && hasPhotos && story.length > 1 && (visualDayEnded || currentDay >= 8) && orderedMoments.some((m) => m.url && String(m.userId) === String(pactCreatorId))
  const { done: ruleDone, needed: ruleNeeded, total: ruleTotal, unit: ruleUnit } = rule
  const videoInput: StoryInput | null = useMemo(() => {
    if (!canSaveVideo) return null
    const creator = pactCreatorId != null ? String(pactCreatorId) : null
    const notes = new Map<number, string>()
    ;(dayNotes.data ?? []).forEach((n) => {
      if (creator == null || String(n.user_id) === creator) notes.set(n.day_number, n.text)
    })
    const fmt = (iso?: string | null) => {
      if (!iso) return ''
      const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
      return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    }
    const first = story[0]?.date
    const last = story[story.length - 1]?.date
    return {
      title: cleanTitle(pact?.title || ''),
      why: pact?.description || null,
      name: creatorName.split(' ')[0],
      dates: first && last ? `${fmt(first)} – ${fmt(last)}` : '',
      story,
      chapters: chapterList,
      moments: orderedMoments.filter((m) => creator == null || String(m.userId) === creator),
      notes,
      ended: presentationEnded,
      kept: completionLooksSuccessful,
      counted: Math.min(ruleTotal, ruleDone),
      needed: Number(pact?.days_required ?? 0) ? ruleNeeded : null,
      countUnit: ruleUnit,
      countTotal: ruleTotal,
      people: (participants || [])
        .filter((p: any) => creator == null || String(p?.id ?? p?.user_id) !== creator)
        .map((p: any) => ({ name: String(p?.full_name || p?.username || p?.user?.full_name || p?.user?.username || 'Someone'), avatarUrl: p?.avatar_url ?? p?.user?.avatar_url ?? null })),
      comments: Number(pact?.comment_count ?? 0),
      unit,
    }
  }, [unit, canSaveVideo, pactCreatorId, dayNotes.data, story, chapterList, orderedMoments, presentationEnded, completionLooksSuccessful, ruleDone, ruleNeeded, ruleTotal, ruleUnit, pact?.title, pact?.description, pact?.days_required, pact?.comment_count, creatorName, participants])
  // On a pact you joined, the result above is its creator's: yours is said under it.
  const myResult = presentationEnded && isParticipant && !isCreatorView && pact?.my_finish_total != null ? finishRule(pact, { mine: true }) : null
  // "6 of 23 days to finish", or "6 of 23 days posted" once the days left can't cover it.
  const finish = useMemo(
    () => (isMoments75 && !presentationEnded ? finishLineFor(pact, { dayNo: currentDay, postedToday, fallbackPosted: fallbackCompleted }) : null),
    [isMoments75, presentationEnded, pact, currentDay, postedToday, fallbackCompleted],
  )
  const [watchersOpen, setWatchersOpen] = useState(false)
  const watchers = useWatchers(Number(pact?.id), isCreatorView && Boolean(pact?.media_locked))
  const pendingAsks = Array.isArray((watchers.data as any)?.pending) ? (watchers.data as any).pending.length : 0
  const [audienceOpen, setAudienceOpen] = useState(false)
  const audience = useAudience({ pact, participants, moments, currentDay, viewerId, isCreatorView, creatorName })
  const [joinAsked, setJoinAsked] = useState(false)
  useEffect(() => {
    // Notifications open the pact with ?watchers=1 so the creator lands on the asks.
    if (isCreatorView && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('watchers') === '1') setWatchersOpen(true)
  }, [isCreatorView])
  const askToJoin = async () => {
    try {
      await joinRequestService.sendRequest(Number(pact?.id))
      setJoinAsked(true)
      toast.success('Asked to join')
    } catch {
      toast.error("Couldn't send that. Try again.")
    }
  }

  useEffect(() => {
    const container = stripRef.current
    const tile = selectedTileRef.current
    if (!container || !tile) return
    const containerRect = container.getBoundingClientRect()
    const tileRect = tile.getBoundingClientRect()
    const target = container.scrollLeft + tileRect.left - containerRect.left - (container.clientWidth - tileRect.width) / 2
    container.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [shownDay, strip])

  const openPhotos = () => {
    const first = orderedMoments.find((m) => m.url)
    if (!first) return
    setSelectedTextId(null)
    setSelectedDay(first.day ?? null)
    setSelectedMomentId(first.id)
    setViewerOpen(true)
  }

  const openViewer = () => {
    if (!current || !orderedMoments.length) return
    const index = Math.max(0, orderedMoments.findIndex((moment) => moment.id === current.id))
    setActiveIndex(index)
    setViewerOpen(true)
  }

  const selectDay = (entry: { day: number }) => {
    // The picture is at the top of the page: bring it back into view.
    if (typeof window !== 'undefined' && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' })
    goToDay(entry.day)
    // The result card stays put on a finished pact, so the day's photo opens over it.
    if (presentationEnded && hasPhotos && orderedMoments.some((m) => m.url && m.day === entry.day)) setViewerOpen(true)
  }


  // A pact with moments opens as the moment itself: full screen, edge to edge, with
  // the pact's name, who posted and like / comment / share on the picture. Swipe for
  // other moments; scroll down for the day strip and the rest.
  const immersive = hasMoments && !lockedForMe && (!presentationEnded || watchingRecap) && (Boolean(current?.url) || pickedEmptyDay || Boolean(shownText))
  const waitingForMoments = momentsLoading && !hasMoments && !lockedForMe && !presentationEnded
  // One slide per photo or text, in the order they were posted, so a swipe always shows the next one, like the
  // feed card. A day with nothing posted is a slide too (missed, rest, today still open). It ends today.
  const slides: PagerSlide[] = useMemo(() => {
    const slideOf = (m: Moment): PagerSlide => ({ key: `m${m.id}`, day: m.day ?? null, momentId: m.id, url: m.url, video: m.type === 'video', alt: m.description || (m.day != null ? `${slot(m.day, weeklyPact)} moment` : 'A moment') })
    const shown = orderedMoments.filter((m) => m.url)
    if (recapMode) return shown.map(slideOf)
    const out = shown.filter((m) => m.day == null).map(slideOf)
    const textSlide = (post: PactText): PagerSlide => ({ key: `t${post.id}`, day: post.day_number, momentId: null, textId: post.id })
    const last = Math.max(starts ? 0 : visualDayEnded ? total : currentDay, reach, ...shown.map((m) => m.day ?? 0), ...texts.map((post) => post.day_number ?? 0))
    for (let d = firstDay; d <= last; d += 1) {
      const ofDay = [
        ...shown.filter((m) => m.day === d).map((m) => ({ at: Date.parse(m.uploadedAt || '') || 0, slide: slideOf(m) })),
        ...texts.filter((post) => post.day_number === d).map((post) => ({ at: Date.parse(post.created_at) || 0, slide: textSlide(post) })),
      ].sort((a, b) => a.at - b.at)
      if (ofDay.length) out.push(...ofDay.map((item) => item.slide))
      // One slide for an empty week, not seven.
      else if (weeklyPact && d > 0 && (weekDay(d) !== d || texts.some((post) => sameSlot(post.day_number, d)))) continue
      else out.push({ key: `d${d}`, day: d, momentId: null })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedMoments, texts, recapMode, starts, visualDayEnded, total, currentDay, reach, firstDay, weeklyPact])
  const activeKey = current ? `m${current.id}` : shownText ? `t${shownText.id}` : `d${shownDay}`
  // The dots: everything on the day on screen.
  const daySlides = slides.filter((slide) => (slide.momentId != null || slide.textId != null) && sameSlot(slide.day, shownDay))
  const dayAt = Math.max(0, daySlides.findIndex((slide) => slide.key === activeKey))
  const onSlide = (slide: PagerSlide) => {
    lastSwipeAt.current = Date.now()
    setSelectedDay(slide.day)
    setSelectedTextId(slide.textId ?? null)
    setSelectedMomentId(slide.momentId)
    const index = slide.momentId != null ? displayMoments.findIndex((moment) => moment.id === slide.momentId) : -1
    if (index >= 0) setActiveIndex(index)
  }
  const glassChip = 'flex h-7 items-center gap-1.5 rounded-full pl-2 pr-2.5 text-[12px] font-extrabold text-white'
  const glass = { background: 'var(--cp-glass, rgba(0,0,0,0.32))', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' } as React.CSSProperties
  // One set of three dots: the pact's menu also holds what can be done with the photo or text on screen.
  const hasOwnerMenu = pact?.id != null && !(presentationEnded && watchingRecap) && (isCreatorView || isParticipant)
  const textActions = useTextPostActions(immersive ? shownText ?? null : null, weeklyPact)
  const postRows = textActions.rows ?? (mineOnScreen && typeof current?.id === 'number'
    ? (close: () => void) => (
        <SettingsButton
          icon={<Pencil />}
          title={current.description ? 'Edit the note' : 'Add a note'}
          sub={current.type === 'video' ? 'On this video' : 'On this photo'}
          arrow
          onClick={() => {
            close()
            setEditingNote({ proofId: Number(current.id), note: current.description ?? '', gif: current.gif ?? null, day: current.day })
          }}
        />
      )
    : null)
  const heroEl = immersive ? (
    <section
      aria-label={`${cleanTitle(pact?.title)}: moments`}
      className="relative !mb-0 w-full shrink-0 select-none overflow-hidden rounded-b-[30px] bg-black transition-[height] duration-300 ease-out text-white [--cp-r:30px] [--cp-inline-z:15]"
      // The buttons over a text's white page are darker, so they still read.
      // A tall photo or video gets nearly the whole screen, so it's shown at full width. Otherwise about two thirds: the photo leads, and what it's about sits right under it.
      style={{ height: tall ? 'max(400px, calc(100dvh - 124px))' : 'min(calc(100dvh - 72px), max(400px, 66dvh))', WebkitTouchCallout: 'none', ...(shownText ? { ['--cp-glass' as string]: 'rgba(23,24,29,0.62)' } : null) }}
      onClick={(event) => {
        // A tap on the photo (not on its buttons, not the end of a swipe) opens it full screen.
        if ((event.target as HTMLElement).closest('button, a, input, textarea, [role="menu"], [role="dialog"]')) return
        if (Date.now() - lastSwipeAt.current < 450) return
        // The left and right edges step through the photos; the middle opens the one on screen.
        const box = event.currentTarget.getBoundingClientRect()
        const x = (event.clientX - box.left) / box.width
        const y = (event.clientY - box.top) / box.height
        if (y > 0.3 && y < 0.66 && (x < 0.18 || x > 0.82)) return stepMoment(x < 0.5 ? -1 : 1)
        if (current?.url) openViewer()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (!event.isPrimary || (event.target as HTMLElement).closest('button, a, input, textarea, [role="menu"], [role="dialog"]')) return
        heldRef.current = false
        holdStart.current = { x: event.clientX, y: event.clientY }
        if (holdTimer.current) clearTimeout(holdTimer.current)
        holdTimer.current = setTimeout(() => {
          heldRef.current = true
          setChromeHidden(true)
        }, 260)
      }}
      onPointerMove={(event) => {
        const start = holdStart.current
        if (start && !heldRef.current && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) endHold()
      }}
      onPointerUp={endHold}
      onPointerCancel={endHold}
      onPointerLeave={endHold}
      onClickCapture={(event) => {
        // Letting go after a hold must not also count as a tap (next / previous moment).
        if (heldRef.current) {
          heldRef.current = false
          event.stopPropagation()
          event.preventDefault()
        }
      }}
    >
      {/* The photo stops above its own strip, which says whose it is, so nothing is written on it. */}
      <div className="absolute inset-x-0 bottom-[52px] top-0">
      <PhotoPager
        slides={slides}
        activeKey={activeKey}
        onChange={onSlide}
        onTall={setTall}
        renderEmpty={(slide) => {
          const post = slide.textId != null ? texts.find((item) => item.id === slide.textId) : null
          if (post) return <TextPostSlide post={post} weekly={weeklyPact} page menu={!hasOwnerMenu} />
          const d = slide.day ?? shownDay
          const entry = story[d - 1]
          const notes = (dayNotes.data ?? []).filter((n) => sameSlot(n.day_number, d))
          return (
            <EmptyDay
              day={d}
              total={total}
              state={entry?.state ?? (d > currentDay ? 'future' : 'missed')}
              date={entry?.date ?? null}
              daysAway={d - currentDay}
              chapter={chapterOf(chapterList, d)}
              canPost={isParticipant && !isEnded && d === currentDay}
              notes={notes.map((n) => ({ name: n.name, text: n.text, mine: String(n.user_id) === String(viewerId) }))}
              myNote={notes.find((n) => String(n.user_id) === String(viewerId))?.text ?? null}
              weekly={weeklyPact}
              onNote={isParticipant && d <= currentDay && entry?.state !== 'future' ? () => setNoteOpen(true) : undefined}
            />
          )
        }}
        renderOver={(slide) => {
          const moment = orderedMoments.find((m) => m.id === slide.momentId)
          if (!moment) return null
          return moment.gif ? (
            <div className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${chromeHidden ? 'opacity-0' : ''}`}>
              <MomentGif name={moment.gif} size={104} lazy={false} className="absolute bottom-3 right-3" />
            </div>
          ) : null
        }}
      />
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 flex h-[52px] items-center gap-2.5 bg-[var(--ink)] pl-4 pr-5 text-[13px]">
        {current ? (
          <ProfileLink username={current.username} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-white">
            <span className="shrink-0 rounded-full ring-[1.5px] ring-white/70">
              <Avatar name={current.authorName || current.username || 'You'} avatarUrl={current.avatarUrl} onFire={current.onFire} size={28} />
            </span>
            {/* A long name gives way; the time always shows. */}
            <span className="flex min-w-0 flex-1">
              <span className="truncate font-extrabold">{mineOnScreen ? 'You' : current.authorName || current.username || 'Someone'}</span>
              <span className="shrink-0 whitespace-pre font-semibold text-white/75"> · {whenOf(current, true)}</span>
            </span>
          </ProfileLink>
        ) : shownText ? (
          <ProfileLink username={shownText.username} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-white">
            <span className="shrink-0 rounded-full ring-[1.5px] ring-white/70">
              <Avatar name={shownText.full_name || shownText.username} avatarUrl={shownText.avatar_url} onFire={shownText.on_fire} size={28} />
            </span>
            <span className="flex min-w-0 flex-1">
              <span className="truncate font-extrabold">{shownText.user_id === Number(viewerId) ? 'You' : shownText.full_name || shownText.username}</span>
              <span className="shrink-0 whitespace-pre font-semibold text-white/75"> · {postedAgo(shownText.created_at)}</span>
            </span>
          </ProfileLink>
        ) : (
          <span className="min-w-0 flex-1 truncate font-semibold text-white/75">{storyDay?.date ? dayDate(storyDay.date) : ''}</span>
        )}
        {/* A dot per photo or text of the day on screen. */}
        {daySlides.length > 1 && (
          <span className="flex shrink-0 items-center gap-[5px]" role="img" aria-label={`Post ${dayAt + 1} of ${daySlides.length}, ${slot(shownDay, weeklyPact)}`}>
            {daySlides.length <= 6
              ? daySlides.map((slide, index) => (
                  <span key={slide.key} className="h-[6px] rounded-full transition-all duration-200" style={{ width: index === dayAt ? 16 : 6, background: index === dayAt ? '#FFFFFF' : 'rgba(255,255,255,0.45)' }} />
                ))
              : <span className="text-[12.5px] font-extrabold tabular-nums text-white/85">{dayAt + 1} of {daySlides.length}</span>}
          </span>
        )}
        <span className="shrink-0 rounded-full bg-white px-2.5 py-[3px] text-[12.5px] font-extrabold text-[var(--ink)]">{slot(shownDay, weeklyPact)}</span>
      </div>
      {flash && (
        <div key={flash.key} className="pact-day-flash pointer-events-none absolute inset-x-0 top-[34%] z-20 flex flex-col items-center text-center text-white" aria-live="polite">
          <span className="text-[43px] font-extrabold leading-none tracking-[-0.02em] [text-shadow:0_2px_18px_rgba(0,0,0,0.55)]">{slot(flash.day, weeklyPact)}</span>
          {!weeklyPact && story[flash.day - 1]?.date && <span className="mt-1 text-[14.5px] font-bold [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]">{dayDate(story[flash.day - 1].date)}</span>}
        </div>
      )}

      <div className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent transition-opacity duration-200 ${chromeHidden || shownText ? 'opacity-0' : ''}`} />

      {/* Top: back, one small chip (audience and day), menu. Nothing else covers the photo. */}
      <div className={`absolute inset-x-0 top-0 z-20 px-2 transition-opacity duration-200 ${chromeHidden ? 'pointer-events-none opacity-0' : ''}`} style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-1">
          <button type="button" onClick={smartBack} aria-label="Go back" className="flex size-11 shrink-0 items-center justify-center rounded-full text-white" style={glass}>
            <ChevronLeft className="size-6" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <span className={glassChip} style={glass} title={`${pact?.proof_submission_frequency === 'weekly' ? 'Weekly' : 'Daily'} · ${pact?.proof_submission_frequency === 'weekly' && total % 7 === 0 ? `${total / 7} weeks` : `${total} days`}`}>
            {pact?.media_locked ? <Lock className="size-[13px]" strokeWidth={2.4} aria-hidden="true" /> : pact?.circle_id != null ? <Users className="size-[13px]" strokeWidth={2.4} aria-hidden="true" /> : pact?.visibility === 'private' ? <Heart className="size-[13px]" strokeWidth={2.4} aria-hidden="true" /> : <Globe className="size-[13px]" strokeWidth={2.4} aria-hidden="true" />}
            {pact?.media_locked ? (pact?.watch_price ? `Private · ₹${pact.watch_price}` : 'Private') : pact?.circle_id != null ? 'Circle' : pact?.visibility === 'private' ? 'Followers' : 'Everyone'}
            {/* The day under the photo already says "Day 28 of 30" for today; up here only when looking at another day. */}
            {!presentationEnded && !starts && !sameSlot(shownDay, currentDay) && (
              <>
                <span aria-hidden="true">·</span>
                {isParticipant && !isEnded && postedToday && <Check className="size-3.5" strokeWidth={3} style={{ color: '#4ADE80' }} aria-label={`Day ${currentDay} done`} />}
                {weeklyPact ? 'Now' : 'Today'}: {slotOf(day, total, weeklyPact)}
              </>
            )}
          </span>
          {presentationEnded && watchingRecap ? (
            <button type="button" onClick={() => setWatchingRecap(false)} aria-label="Close recap" className="ml-auto flex size-11 items-center justify-center rounded-full text-white" style={glass}>
              <X className="size-5" />
            </button>
          ) : (
            pact?.id != null && (
              <span className="ml-auto flex items-center gap-1.5">
                <PactChatButton pactId={Number(pact.id)} onDark />
                {hasOwnerMenu && <PactOwnerMenu pact={pact} role={isCreatorView ? 'creator' : 'member'} onDark onShare={() => void sharePact()} onVideo={canSaveVideo ? () => setVideoOpen(true) : undefined} post={postRows} />}
              </span>
            )
          )}
        </div>
      </div>

      {/* For screen readers and keyboards; a finger swipes. */}
      {slides.length > 1 && (
        <>
          <button type="button" onClick={() => stepMoment(-1)} className="sr-only">Previous photo or day</button>
          <button type="button" onClick={() => stepMoment(1)} className="sr-only">Next photo or day</button>
        </>
      )}
      <div className={`pointer-events-none absolute right-3 z-20 transition-opacity duration-200 ${chromeHidden ? 'opacity-0' : ''}`} style={{ top: 'calc(max(0.5rem, env(safe-area-inset-top)) + 56px)' }}>
        {storyDay?.comebackAfter != null && (
          <span
            className="ml-auto flex shrink-0 -rotate-3 items-center gap-1 rounded-[12px] px-2.5 py-1 text-[12px] font-extrabold"
            style={{ background: '#E9EEF8', color: '#20232B', border: '0.5px solid var(--edge-btn)' }}
          >
            <RotateCcw className="size-3" strokeWidth={3} aria-hidden="true" />
            Came back after {storyDay.comebackAfter} {unitWord(storyDay.comebackAfter, rule.unit)}
          </span>
        )}
      </div>
    </section>
  ) : null

  const topicsEl = Array.isArray(pact?.topics) && pact.topics.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
              {(pact.topics as string[]).map((t) =>
                // Topic pages list Everyone pacts only, so only public pacts link there.
                pact?.visibility === 'public' ? (
                  <Link key={t} href={`/topics/${encodeURIComponent(t)}`} className="flex min-h-8 items-center text-[12.5px] font-bold text-[var(--navy)]">
                    #{t}
                  </Link>
                ) : (
                  <span key={t} className="flex min-h-8 items-center text-[12.5px] font-bold text-[var(--muted)]">#{t}</span>
                ),
              )}
            </div>
          ) : null

  const headerEl = (
    <>
        <div className="shrink-0">
          <div className="flex items-center gap-x-1.5">
            <button type="button" onClick={smartBack} aria-label="Go back" className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)]">
              <ChevronLeft className="size-6" strokeWidth={2} aria-hidden="true" />
            </button>
            {pact?.media_locked ? (
              <span className="flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-2 pr-2.5 text-[12px] font-extrabold" style={{ background: '#E9EEF8', color: 'var(--pacts-ink)' }}>
                <Lock className="size-[13px]" strokeWidth={2.4} aria-hidden="true" />
                {pact?.watch_price ? `Private · ₹${pact.watch_price}` : 'Private'}
              </span>
            ) : pact?.circle_id != null ? (
              <span className="flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-2 pr-2.5 text-[12px] font-extrabold" style={{ background: '#243B70', color: '#FFFFFF' }}>
                <Users className="size-[13px]" strokeWidth={2.4} aria-hidden="true" />
                Circle only
              </span>
            ) : (
              <span className="flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-2 pr-2.5 text-[12px] font-extrabold" style={{ background: 'var(--card)', border: '0.5px solid var(--hairline)', color: 'var(--ink)' }}>
                {pact?.visibility === 'private' ? <Heart className="size-[13px]" strokeWidth={2.4} aria-hidden="true" /> : <Globe className="size-[13px]" strokeWidth={2.4} aria-hidden="true" />}
                {pact?.visibility === 'private' ? 'Followers' : 'Everyone'}
              </span>
            )}
            <span className="flex h-7 min-w-0 items-center rounded-full px-2.5 text-[12px] font-bold" style={{ background: 'var(--card)', border: '0.5px solid var(--hairline)', color: 'var(--ink)' }}>
              <span className="truncate">
              {pact?.proof_submission_frequency === 'weekly' ? 'Weekly' : 'Daily'} · {pact?.proof_submission_frequency === 'weekly' && total % 7 === 0 ? `${total / 7} ${total === 7 ? 'week' : 'weeks'}` : `${total} days`}
              </span>
            </span>
            {/* The action row under the media carries Tip; the header only does when that row is hidden. */}
            {!isCreatorView && !(!presentationEnded && !lockedForMe && (hasMoments || isParticipant)) && (
              <TipButton creatorId={creatorId} creatorName={creatorName} creatorAvatarUrl={pact?.creator_avatar_url} context={pact?.title} pactId={Number(pact?.id)} tipsEnabled={typeof pact?.creator_tips_enabled === 'boolean' ? pact.creator_tips_enabled : undefined} locked={Boolean(pact?.media_locked)} className="ml-auto !h-8 !px-3 !text-[12.5px]" />
            )}
            <span className="ml-auto flex shrink-0 items-center">
              {pact?.id != null && <PactChatButton pactId={Number(pact.id)} />}
              {pact?.id != null && (isCreatorView || isParticipant) && <PactOwnerMenu pact={pact} role={isCreatorView ? 'creator' : 'member'} onShare={() => void sharePact()} onVideo={canSaveVideo ? () => setVideoOpen(true) : undefined} />}
            </span>
          </div>
          <h1 className="mt-0.5 line-clamp-2 font-sans text-[16px] font-extrabold leading-[1.15] tracking-[-0.0125em] text-[var(--ink)]">
            {cleanTitle(pact?.title)}
          </h1>
          {topicsEl}
          {pact?.visibility === 'public' && !pact?.media_locked && (
            <ShowedUpLine pactId={Number(pact?.id)} enabled={participants.length > 1 || Number(pact?.join_count ?? 0) > 0} />
          )}
        </div>

    </>
  )
  // One tile per day, or per week on an "Every week" pact (its first post stands for the week).
  const tiles = strip && weeklyPact ? weekTiles(story).map((w) => strip[w.day - 1]).filter(Boolean) : strip ?? []
  const stripEl = (
    <>
        {(() => {
          // Under the full photo the day and finish line are already said once; don't repeat them here.
          const dayCount = !presentationEnded && !immersive ? (
            <div className="shrink-0 text-right leading-[1.25]">
              <h2 className="flex items-center justify-end gap-1 whitespace-nowrap text-[13px] font-extrabold">
                {isParticipant && !isEnded && postedToday && <Check className="size-3.5" strokeWidth={3} style={{ color: '#22663F' }} aria-label={`Day ${currentDay} done`} />}
                <MarkProgress value={total ? day / total : 0} size={14} track="var(--hairline)" />
                {starts ? `Starts ${starts}` : slotOf(day, total, weeklyPact)}
              </h2>
              <p className="whitespace-nowrap text-[11.5px] font-semibold text-[var(--muted)]">
                {finish ? finish.long : dayLabel}
              </p>
            </div>
          ) : null
          return showModernStrip ? (
            <>
            {!recapMode && !lockedForMe && story.length > 1 && (
              <JumpChips
                weekly={weeklyPact}
                current={shownDay}
                today={!visualDayEnded ? currentDay : null}
                comebacks={story.filter((d) => d.comebackAfter != null).map((d) => d.day)}
                bestDay={bestDay}
                onJump={(d) => selectDay({ day: d })}
                onAllDays={!immersive && story.length >= 7 ? () => setDaysOpen(true) : undefined}
              />
            )}
            <div className="flex shrink-0 items-center gap-2">
              <div ref={stripRef} className="relative flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-0.5 py-1 scrollbar-hide" role="group" aria-label="Pact day strip. Press and hold, then slide, to move through the days.">
                {(strip.length > 0 && dayZero.length > 0 ? [dayZeroTile(dayZero[0]), ...tiles] : tiles).map((entry) => {
                  const isToday = !visualDayEnded && entry.date === localToday
                  const isPast = entry.date < localToday
                  const isSelected = sameSlot(shownDay, entry.day)
                  const posts = weeklyPact && entry.day > 0 ? orderedMoments.filter((m) => sameSlot(m.day, entry.day)).length : momentsPerDay.get(entry.day) || 0
                  const isRest = !entry.has_moment && isPast && Boolean(entry.is_rest)
                  const isMissed = !entry.has_moment && isPast && !isRest
                  const isFuture = !entry.has_moment && !isPast && !isToday
                  const videoUrl = entry.video_url || undefined
                  return (
                    <button
                      key={entry.day}
                      ref={isSelected ? selectedTileRef : undefined}
                      data-day={entry.day}
                      type="button"
                      aria-label={`${slot(entry.day, weeklyPact)}${story[entry.day - 1]?.comebackAfter != null ? ', comeback' : ''}${entry.has_moment ? `, ${posts > 1 ? `${posts} moments` : entry.type === 'video' ? 'video' : 'photo'}` : isToday ? (weeklyPact ? ', this week' : ', today') : isRest ? (weeklyPact ? ', nothing due' : ', rest day') : isMissed ? ', no post' : ', upcoming'}`}
                      aria-pressed={isSelected}
                      onClick={() => selectDay(entry)}
                      className={`relative h-14 ${weeklyPact ? 'w-[64px]' : 'w-11'} shrink-0 overflow-hidden rounded-[12px] transition-transform active:scale-95 ${entry.has_moment ? 'cursor-pointer bg-[var(--navy)]' : isRest ? 'bg-[#E6F2EA]' : isMissed ? 'border border-[var(--hairline)] bg-[var(--card)]' : 'bg-[var(--card-muted)]'} ${isToday && !entry.has_moment ? 'ring-2 ring-[var(--navy)]' : ''} ${isFuture ? 'border border-dashed border-[var(--seat-border)]' : ''} ${isSelected && entry.has_moment ? 'ring-2 ring-[var(--navy)]' : ''}`}
                    >
                      {entry.has_moment && entry.type === 'photo' && entry.thumbnail_url ? (
                        <SafePhoto src={entry.thumbnail_url!} className="size-full object-cover" />
                      ) : entry.has_moment && entry.type === 'video' && videoUrl ? (
                        <video src={`${videoUrl}#t=0.1`} muted playsInline preload="auto" className="size-full object-cover" />
                      ) : null}
                      {story[entry.day - 1]?.comebackAfter != null && (
                        <span className="absolute bottom-0.5 left-0.5 z-20 size-2 rounded-full bg-[#E9EEF8] ring-[1.5px] ring-white" aria-hidden="true" />
                      )}
                      {posts > 1 && (
                        <span className="absolute right-0 top-0 z-10 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-black/60 px-0.5 text-[8.5px] font-extrabold text-white" aria-hidden="true">
                          {posts}
                        </span>
                      )}
                      <span className={`absolute inset-0 z-10 flex items-end justify-center pb-1 text-[10px] font-extrabold ${entry.has_moment ? 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.7)]' : 'text-[var(--muted)]'}`}>{isRest && !weeklyPact ? 'Rest' : weeklyPact ? slot(entry.day, true) : `D${entry.day}`}</span>
                    </button>
                  )
                })}
              </div>
              {dayCount}
            </div>
            </>
          ) : (
            <div className="shrink-0">
              <div className="flex gap-[5px]" aria-label={`${total} pact days`}>
                {Array.from({ length: total }).map((_, index) => {
                  const isDone = index < completed
                  const isToday = !visualDayEnded && index === currentDay - 1
                  return (
                    <span key={index} className="flex h-1 flex-1 overflow-hidden rounded-[2px] bg-[var(--hairline)]">
                      {isDone ? (
                        <span className="h-full w-full bg-[var(--navy)]" />
                      ) : isToday ? (
                        <span className="h-full w-1/2 bg-[var(--navy)]" />
                      ) : !isEnded && index < currentDay - 1 ? (
                        <span className="h-full w-full border border-dashed border-[var(--missed-border)] bg-transparent" />
                      ) : null}
                    </span>
                  )
                })}
              </div>
              {dayCount && <div className="mt-2 flex justify-end">{dayCount}</div>}
            </div>
          )
        })()}

    </>
  )
  const audienceEl = (
    <>
        <PactAudienceLine row={immersive} starts={starts} pact={pact} audience={audience} ended={presentationEnded || isEnded} isCreatorView={isCreatorView} creatorName={creatorName} pendingAsks={pendingAsks} canViewMoments={!lockedForMe && pact?.can_view_moments !== false} onOpen={() => setAudienceOpen(true)} />

    </>
  )
  const mediaEl = (
    <>
        <section
          onTouchStart={(event) => {
            const touch = event.touches[0]
            swipeRef.current = touch && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, at: performance.now() } : null
          }}
          onTouchEnd={(event) => {
            const start = swipeRef.current
            swipeRef.current = null
            const touch = event.changedTouches[0]
            if (!start || !touch || lockedForMe) return
            const dx = touch.clientX - start.x
            const dy = touch.clientY - start.y
            const flick = Math.abs(dx) / Math.max(1, performance.now() - start.at) > 0.3
            if (Math.abs(dx) < Math.abs(dy) * 1.2 || (Math.abs(dx) < 40 && !(flick && Math.abs(dx) >= 24))) return
            lastSwipeAt.current = Date.now()
            stepDay(dx < 0 ? 1 : -1)
          }}
          onClick={(event) => {
            if (lockedForMe) return
            if ((event.target as HTMLElement).closest('button,a')) return
            // A swipe that ends on the card isn't a tap.
            if (Date.now() - lastSwipeAt.current < 450) return
            openViewer()
          }}
          // A finished pact's result sits in the flow, so the card is always tall enough for it.
          className={`relative -mx-1.5 flex shrink-0 grow flex-col ${presentationEnded && !watchingRecap && completionView !== 'empty' ? '' : 'min-h-[320px] basis-0'} cursor-pointer overflow-hidden rounded-[22px] bg-[var(--pacts-bg)] ${hasMoments ? 'cp-inline' : ''} [--cp-r:22px] [--cp-inline-z:25]`}
          aria-label="Moments"
        >
          {lockedForMe && (
            <div className="absolute inset-0 z-40">
              <LockedMedia pact={pact} variant="page" className="h-full" />
            </div>
          )}
          {!hasMoments && (
            <>
              <div className="absolute left-[60px] top-0 size-[190px] rounded-full bg-white/50" />
              <div className="absolute bottom-0 left-[-20px] right-[-20px] h-[210px] rounded-[50%_50%_0_0] bg-white/40" />
            </>
          )}
          {hasMoments && <div className="absolute inset-x-0 bottom-0 h-[190px] bg-[linear-gradient(180deg,rgba(18,19,26,0)_0%,rgba(18,19,26,0.72)_100%)]" />}

          {presentationEnded && !watchingRecap ? (
            completionView === 'empty' ? (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[var(--pacts-bg)] px-6 text-center text-[var(--ink)]">
                <span className="mb-5 flex size-20 items-center justify-center rounded-full border border-dashed border-[var(--edge-btn)]">
                  <ImageIcon className="size-9" aria-hidden="true" />
                </span>
                <h2 className="text-[22px] font-extrabold leading-8">Nothing was shared</h2>
                <p className="mt-2 max-w-[260px] text-[14.5px] font-semibold leading-5 text-[var(--muted)]">This pact ended without moments</p>
              </div>
            ) : (
              <EndedResult
                kept={completionLooksSuccessful}
                endedText={daysSinceEnded(pact?.end_date) != null ? `${endedLabel(pact?.end_date)} · ${endedOnDate(pact?.end_date)}` : endedLabel(pact?.end_date)}
                rule={rule}
                total={total}
                posted={Number(pact?.days_completed ?? fallbackCompleted)}
                rests={restDays}
                needed={Number(pact?.days_required ?? 0) ? rule.needed : null}
                days={dayMarks(pact)}
                moments={moments}
                mine={myResult}
                onPhotos={hasPhotos ? openPhotos : null}
                onVideo={canSaveVideo ? () => setVideoOpen(true) : null}
              />
            )
          ) : (
            <>
          {presentationEnded && watchingRecap && (
            <button type="button" onClick={() => setWatchingRecap(false)} aria-label="Close recap" className="absolute right-4 top-4 z-30 flex size-11 items-center justify-center rounded-full bg-white text-[var(--navy)]">
              <X className="size-5" />
            </button>
          )}
          {hasMoments && current?.url && (
            current.type === 'video' ? (
              <AutoPlayVideo key={current.id} src={current.url} soundButtonClassName="right-3 top-3" className="absolute inset-0 size-full object-cover" />
            ) : (
              <SafePhoto src={current.url} alt={caption} className="absolute inset-0 size-full object-cover" />
            )
          )}

          {hasMoments && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-black/75 via-black/35 to-transparent" />
          )}

          {hasMoments && current && (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
              <div className="pointer-events-none absolute left-3.5 right-14 top-2.5 flex items-center gap-2.5 text-white" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.45)' }}>
                <span className="flex size-[34px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--navy)] text-[12px] font-extrabold text-white ring-2 ring-white/70">
                  {String(current.authorName || current.username || 'Y').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'Y'}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-extrabold">{current.authorName || current.username || 'You'}</span>
                  <span className="block truncate text-[12px] opacity-90">{momentWhen}</span>
                </span>
              </div>
              <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-10 text-white">
                <span className="rounded-[9px] px-2.5 py-[3px] text-[11.5px] font-extrabold" style={{ backgroundColor: 'rgba(255,255,255,0.24)' }}>
                  Posted {slot(current.day ?? day, weeklyPact)}
                  {currentDayMoments.length > 1 ? ` · ${positionInDay + 1} of ${currentDayMoments.length}` : ''}
                </span>
                <p className="mt-1.5 line-clamp-2 text-[15px] font-extrabold leading-[1.2]" style={{ textShadow: '0 1px 8px rgba(0,0,0,0.45)' }}>{caption}</p>
                {currentDayMoments.length > 1 && (
                  <div className="mt-2 flex items-center gap-[5px]" role="img" aria-label={`Moment ${positionInDay + 1} of ${currentDayMoments.length} on Day ${current.day}`}>
                    {currentDayMoments.map((moment, index) => (
                      <span
                        key={moment.id}
                        className="h-1.5 rounded-full transition-all duration-200"
                        style={{ width: index === positionInDay ? 16 : 6, background: index === positionInDay ? '#FFFFFF' : 'rgba(255,255,255,0.5)' }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {!hasMoments && !isEnded && !isParticipant && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center text-[var(--ink)]">
              {needsCircleJoin ? (
                <>
                  <div className="text-[17px] font-extrabold tracking-[-0.3px]">Moments stay in the circle</div>
                  <div className="mt-1 max-w-[280px] text-[13px] font-semibold text-[var(--muted)]">
                    This pact is part of {circleName}. Join the circle to see its moments.
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[17px] font-extrabold tracking-[-0.3px]">{slot(1, weeklyPact)} is coming</div>
                  <div className="mt-1 max-w-[260px] text-[13px] font-semibold text-[var(--muted)]">
                    {String(pact?.creator_full_name || pact?.creator_username || 'They').split(' ')[0]} hasn&apos;t posted yet. Check back soon.
                  </div>
                </>
              )}
            </div>
          )}

          {!hasMoments && isEnded && !presentationEnded && (
            <div className="absolute inset-0 flex items-center justify-center px-5 text-center text-[var(--ink)]">
              <p className="text-[15px] font-semibold">No moments yet</p>
            </div>
          )}
            </>
          )}
        </section>
    </>
  )
  // The comments belong to the photo on screen; with none (an empty day), to the pact.
  const pactComments = Number(pact?.comment_count ?? 0)
  const textTarget = (post: PactText) => ({ id: post.id, kind: 'text' as const, count: post.comment_count, label: `${post.user_id === Number(viewerId) ? 'Your' : `${writerFirstName(post)}'s`} post${post.day_number != null ? ` · ${slot(post.day_number, weeklyPact)}` : ''}` })
  const photo: { id: number; kind?: 'text'; count: number; label: string } | null = immersive && shownText ? textTarget(shownText) : immersive && typeof current?.id === 'number' ? { id: current.id, count: Number(current.commentCount ?? 0), label: `${mineOnScreen ? 'Your' : `${String(current.authorName || current.username || 'Someone').split(/\s+/)[0]}'s`} ${current.type === 'video' ? 'video' : 'photo'}${current.day != null ? ` · ${slot(current.day, weeklyPact)}` : ''}` } : null
  const commentsShown = photo ? photo.count : pactComments
  const openComments = (aboveViewer = false, all = false) => onComment(aboveViewer, starts ? 0 : Math.min(shownDay, currentDay), photo ? { ...photo, all } : null)
  const postLabel = weeklyPact && !starts ? `Post week ${pactWeek(currentDay) + 1}` : `Post Day ${starts ? 0 : currentDay}`
  const actionsEl = (
    <>
        {!presentationEnded && !lockedForMe && (hasMoments || isParticipant) && (
          <div data-post-row="4" className="-mx-1 -mt-1 flex shrink-0 items-center gap-1">
            <LikeButton variant="row" pactId={Number(pact.id)} count={Number(pact?.like_count ?? 0)} liked={Boolean(pact?.is_liked_by_me)} />
            <button type="button" onClick={() => openComments()} aria-label={`Comments, ${commentsShown}`} className="flex h-11 items-center gap-1.5 px-2 text-[13px] font-extrabold text-[var(--ink)] transition active:scale-95">
              <MessageCircle className="h-[23px] w-[23px]" strokeWidth={2} />
              {commentsShown > 0 && commentsShown}
            </button>
            <button type="button" onClick={() => (dayCard || thenNow ? setShareOpen(true) : void sharePact())} aria-label="Share" className="flex h-11 w-10 items-center justify-center text-[var(--ink)] transition active:scale-95">
              <Share className="h-[21px] w-[21px]" strokeWidth={2} />
            </button>
            <div className="ml-auto flex items-center gap-1.5">
              {!isCreatorView && (
                <TipButton variant={hasMoments ? 'soft' : 'row'} creatorId={creatorId} creatorName={creatorName} creatorAvatarUrl={pact?.creator_avatar_url} context={pact?.title} count={Number(pact?.tip_count ?? 0)} pactId={Number(pact?.id)} tipsEnabled={typeof pact?.creator_tips_enabled === 'boolean' ? pact.creator_tips_enabled : undefined} locked={Boolean(pact?.media_locked)} />
              )}
              {!hasMoments && story.length >= 7 && (
                <button type="button" onClick={() => setDaysOpen(true)} className="h-11 whitespace-nowrap px-1 text-[13px] font-bold text-[var(--navy)]">
                  All {weeklyPact ? `${rule.total} weeks` : `${story.length} days`}
                </button>
              )}
              {isParticipant && !isEnded && hasMoments && (
                postedToday || postedThisWeek ? (
                  <PostChoices label="Add another moment" tone="pale" onPick={onAddMoment} className="flex h-11 items-center gap-1.5 rounded-full bg-[#E9EEF8] px-4 text-[13px] font-bold text-[var(--pacts-ink)] transition active:scale-95">
                    <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
                    Add
                  </PostChoices>
                ) : (
                  <PostChoices label={postLabel} onPick={onAddMoment} className="flex h-11 items-center gap-[7px] whitespace-nowrap rounded-full bg-[var(--navy)] px-[18px] text-[13.5px] font-bold text-white transition active:scale-95">
                    <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
                    {postLabel}
                  </PostChoices>
                )
              )}
            </div>
          </div>
        )}

    </>
  )

  // Without a photo on screen to swipe from (nothing posted yet, or the pact is over), texts are a list, newest first.
  const textsEl = !immersive && !lockedForMe && texts.length > 0 ? (
    <div className="flex flex-col gap-3" role="region" aria-label="Posts">
      {texts.map((post) => (
        <TextPostCard key={post.id} post={post} weekly={weeklyPact} onComment={() => onComment(false, post.day_number, textTarget(post))} />
      ))}
    </div>
  ) : null

  // Nobody has posted a photo yet: a page of its own, where each fact is said once.
  const quiet = !hasMoments && !lockedForMe && !presentationEnded && !isEnded
  const why = String(pact?.description || '').trim()
  const quietEl = quiet ? (
    <div className="flex flex-col gap-4">
      <div>
        <div className="-mx-2.5 flex items-center">
          <button type="button" onClick={smartBack} aria-label="Go back" className="flex size-11 items-center justify-center rounded-full">
            <ChevronLeft className="size-6" strokeWidth={2} aria-hidden="true" />
          </button>
          <span className="ml-auto flex items-center gap-1">
            {!isCreatorView && !isParticipant && (
              <TipButton creatorId={creatorId} creatorName={creatorName} creatorAvatarUrl={pact?.creator_avatar_url} context={pact?.title} pactId={Number(pact?.id)} tipsEnabled={typeof pact?.creator_tips_enabled === 'boolean' ? pact.creator_tips_enabled : undefined} locked={Boolean(pact?.media_locked)} variant="soft" />
            )}
            {pact?.id != null && <PactChatButton pactId={Number(pact.id)} />}
            {pact?.id != null && (isCreatorView || isParticipant) && <PactOwnerMenu pact={pact} role={isCreatorView ? 'creator' : 'member'} onShare={() => void sharePact()} onVideo={canSaveVideo ? () => setVideoOpen(true) : undefined} />}
          </span>
        </div>
        <h1 className="mt-0.5 line-clamp-3 break-words text-[24px] font-extrabold leading-[1.1] tracking-[-0.0175em]">{cleanTitle(pact?.title)}</h1>
        <div className="mt-1">
          <PactPeopleLine pact={pact} audience={audience} pendingAsks={isCreatorView ? pendingAsks : 0} onOpen={() => setAudienceOpen(true)} />
        </div>
      </div>
      {isParticipant && (
        <>
          <PactWeekStrip story={story} today={currentDay} weekly={weeklyPact} onOpen={() => setDaysOpen(true)} />
          <PostDayCard starts={starts} day={currentDay} totalDays={total} rule={isMoments75 ? rule : null} endDate={pact?.end_date} timeZone={pact?.timezone} alone={audience.people.length < 2} onPost={onAddMoment} />
          {actionsEl}
        </>
      )}
      {textsEl}
      {(why || topicsEl) && (
        <div className="border-t border-[var(--hairline)] pt-3.5 text-[14px] leading-[1.45]">
          {why && (
            <p className="break-words">
              <span className="text-[var(--muted)]">Why: </span>
              {why}
            </p>
          )}
          {topicsEl}
        </div>
      )}
    </div>
  ) : null

  // Under the photo: one panel per subject, each with its own colour strip.
  const special = <DayLine tone="light" hideDay hideComeback className="" day={shownDay} total={total} story={storyDay} feeling={current?.feeling ?? null} metric={current?.metric ?? null} unit={unit} />
  const hasSpecial = !starts && (current?.feeling != null || current?.metric != null || Boolean(storyDay?.milestones.some((m) => m.kind !== 'comeback' && (m.kind !== 'first' || shownDay !== 1))))
  const heroMetaEl = immersive ? (
    <div className="flex shrink-0 flex-col gap-3">
      {actionsEl}
      <Panel
        tone="pact"
        level={1}
        title={cleanTitle(pact?.title)}
        sub={starts ? `Starts ${starts}` : `${shownDay === 0 ? 'Day 0 · before the start' : weeklyPact ? `Week ${pactWeek(shownDay) + 1} of ${rule.total}` : `Day ${shownDay} of ${total}`}${storyDay?.date ? ` · ${dayDate(storyDay.date)}` : ''}`}
      >
        {starts || finish || hasSpecial ? (
          <div className="flex flex-col gap-2.5 px-4 py-3">
            {/* How often it asks for a post, and whether you're done for now. */}
            {(starts || finish) && (
              <div>
                <p className="flex items-center gap-2 text-[13.5px] font-extrabold">
                  <Repeat className="size-4 shrink-0 text-[var(--navy)]" strokeWidth={2.6} aria-hidden="true" />
                  <span className="min-w-0 flex-1">{weeklyPact ? 'One post a week' : 'One post a day'}</span>
                  {isParticipant && !starts && (weeklyPact ? postedThisWeek : postedToday) ? (
                    <span className="flex h-6 shrink-0 items-center gap-1 rounded-full bg-[var(--pacts-bg)] px-2.5 text-[12.5px] text-[var(--navy)]">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                      {weeklyPact ? 'Done this week' : 'Done today'}
                    </span>
                  ) : isParticipant && !starts && weeklyPact ? (
                    <span className="flex h-6 shrink-0 items-center rounded-full bg-[#FFE48A] px-2.5 text-[12.5px]">
                      {daysLeftInWeek(currentDay, total) === 1 ? 'Last day this week' : `${daysLeftInWeek(currentDay, total)} days left this week`}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-[var(--muted)]">{rhythmFinish(rule)}</p>
              </div>
            )}
            {!starts && (
              finish && (
                <div>
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
                    <span className="font-extrabold">{finish.long}</span>
                    {finish.reachable && finish.left > 0 && rule.done > 0 && <span className="font-semibold text-[var(--muted)]">{finish.short}</span>}
                  </p>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#E3E6EB]" aria-hidden="true">
                    <span className="block h-full rounded-full bg-[var(--navy)]" style={{ width: `${Math.max(rule.done > 0 ? 4 : 0, Math.min(100, (rule.done / Math.max(1, rule.needed)) * 100))}%` }} />
                  </span>
                </div>
              )
            )}
            {hasSpecial && special}
          </div>
        ) : null}
      </Panel>
      {photo && (
        <PhotoTalk
          pactId={Number(pact.id)}
          momentId={photo.id}
          text={photo.kind === 'text'}
          poster={mineOnScreen ? 'You' : String(current?.authorName || current?.username || 'Someone').split(/\s+/)[0]}
          posterUsername={current?.username}
          note={current?.description || null}
          count={photo.count}
          pactCount={pactComments}
          me={viewerId != null ? Number(viewerId) : null}
          video={current?.type === 'video'}
          onOpen={(all) => openComments(false, all)}
        />
      )}
      {/* No days to show until the pact starts. */}
      {strip?.length !== 0 && (
        <Panel
          tone="days"
          title={weeklyPact ? 'Weeks' : 'Days'}
          aside={
            showModernStrip && !recapMode && story.length >= 7 ? (
              <button type="button" onClick={() => setDaysOpen(true)} className="flex min-h-11 shrink-0 items-center gap-1 text-[12.5px] font-extrabold text-[var(--ink)]">
                <CalendarDays className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                All {weeklyPact ? `${rule.total} weeks` : `${story.length} days`}
              </button>
            ) : null
          }
        >
          <div className="flex flex-col gap-1 px-3 pb-3 pt-1.5">{stripEl}</div>
        </Panel>
      )}
      <Panel tone="people" title="People">
        {/* Who else posted that day; for one person on Day 0 the photo already says it. */}
        {showedUpOnDay.members > 1 && (shownDay > 0 || showedUpOnDay.people.length > 1) && (
          <ShowedUpRow tone="light" people={showedUpOnDay.people} members={showedUpOnDay.members} day={shownDay} currentId={current?.id ?? null} weekly={weeklyPact} onPick={(id) => goToDay(orderedMoments.find((m) => m.id === id)?.day ?? shownDay, id)} />
        )}
        {audienceEl}
      </Panel>
    </div>
  ) : null

  if (waitingForMoments) {
    return (
      <main id="main" className="min-h-[calc(100dvh-72px)] bg-[var(--paper)]" aria-busy="true">
        <div className="relative w-full overflow-hidden bg-[#111216] text-white" style={{ height: 'calc(100dvh - 72px)' }}>
          <div className="absolute inset-0 animate-pulse bg-[radial-gradient(120%_80%_at_30%_20%,#2A2C35_0%,#15161B_60%,#0E0F12_100%)]" />
          <div className="absolute inset-x-0 top-0 z-10 px-3" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
            <button type="button" onClick={smartBack} aria-label="Go back" className="flex size-11 items-center justify-center rounded-full text-white" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <ChevronLeft className="size-6" strokeWidth={2.2} aria-hidden="true" />
            </button>
            <h1 className="mt-2.5 line-clamp-2 px-1 text-[22px] font-extrabold leading-[1.08] tracking-[-0.015em] text-white">{cleanTitle(pact?.title)}</h1>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main id="main" className={`flex min-h-[calc(100dvh-72px)] flex-col bg-[var(--paper)] text-[var(--ink)] ${immersive ? 'pb-3' : 'px-4 pb-3 pt-2'}`}>
      {heroEl}
      {/* pb-24: clearance for the floating BottomNav. The media card takes whatever height is left. */}
      <div className={`mx-auto flex w-full max-w-[420px] flex-1 flex-col gap-2 pb-24 ${immersive ? 'px-4 pt-3' : ''}`}>
        {quietEl}
        {!immersive && !quiet && headerEl}
        {heroMetaEl}
        {!immersive && !quiet && stripEl}
        {!immersive && !quiet && audienceEl}
        {/* "Hasn't posted yet" would be wrong above their own words. */}
        {!immersive && !(quiet && (isParticipant || texts.length > 0)) && mediaEl}
        {!immersive && !quiet && actionsEl}
        {(isEnded || presentationEnded) && (
          <footer className="flex min-h-12 shrink-0 flex-wrap items-center gap-2">
            {presentationEnded && completionLooksSuccessful && !watchingRecap ? (
              <>
                {shareButton}
                {againButton}
              </>
            ) : presentationEnded && !completionLooksSuccessful ? (
              isCreatorView && completionView !== 'empty' ? (
                <>
                  {shareButton}
                  {againButton}
                </>
              ) : (
                <button type="button" onClick={onRestart} className="h-12 w-full rounded-full px-5 text-[13px] font-bold text-white" style={{ background: '#D92D20' }}>
                  Go again
                </button>
              )
            ) : presentationEnded && watchingRecap ? (
              <button type="button" onClick={() => setWatchingRecap(false)} aria-label="Close recap" className="flex size-12 items-center justify-center rounded-full border border-[var(--hairline)] text-[var(--navy)]">
                <span aria-hidden="true">×</span>
              </button>
            ) : (
              <div className="flex flex-1" />
            )}
          </footer>
        )}
        {!quiet && textsEl}
        {!isParticipant && !presentationEnded && (
          <div className="flex shrink-0 flex-col gap-2">
            {canJoin ? (
              <button type="button" onClick={onJoin} disabled={isJoining} className="h-12 w-full rounded-full bg-[var(--navy)] px-5 text-[13.5px] font-bold text-white disabled:opacity-60">
                {isJoining ? 'Joining…' : 'Join this pact'}
              </button>
            ) : needsCircleJoin ? (
              <Link
                href={`/circles/${pact.circle_id}`}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[var(--navy)] px-5 text-[13.5px] font-bold text-white"
              >
                Join {circleName.length > 28 ? 'the circle' : circleName}
              </Link>
            ) : joinBlockReason === 'request_required' ? (
              <button type="button" onClick={() => void askToJoin()} disabled={joinAsked} className="h-12 w-full rounded-full bg-[var(--navy)] px-5 text-[13.5px] font-bold text-white disabled:opacity-60">
                {joinAsked ? 'Asked to join' : 'Ask to join the pact'}
              </button>
            ) : (
              <p className="text-center text-[12.5px] text-[var(--muted)]">{joinMessage[joinBlockReason || ''] || 'Joining is unavailable'}</p>
            )}
            <button type="button" onClick={onStartOwnVersion} className="h-11 w-full rounded-full border border-[var(--hairline)] text-[13px] font-semibold text-[var(--ink-soft)]">
              Start my own version
            </button>
          </div>
        )}
      </div>
      <PactAudienceSheet
        open={audienceOpen}
        onClose={() => setAudienceOpen(false)}
        pact={pact}
        audience={audience}
        ended={presentationEnded || isEnded}
        isCreatorView={isCreatorView}
        creatorName={creatorName}
        canViewMoments={!lockedForMe && pact?.can_view_moments !== false}
        showTurnOnTips={showTurnOnTips}
        isParticipant={isParticipant}
        currentDay={currentDay}
        starts={starts}
        pendingAsks={pendingAsks}
        onWatch={(momentId) => {
          const target = moments.find((moment) => moment.id === momentId)
          setAudienceOpen(false)
          if (!target) return
          setSelectedTextId(null)
          setSelectedDay(target.day ?? null)
          setSelectedMomentId(target.id)
          const index = displayMoments.findIndex((moment) => moment.id === target.id)
          if (index >= 0) setActiveIndex(index)
        }}
        onPost={(start) => { setAudienceOpen(false); onAddMoment(start) }}
        onInvite={() => { setAudienceOpen(false); onInvite() }}
        onPrivacy={() => {
          setAudienceOpen(false)
          // Let the first sheet finish leaving history before the next one pushes its own entry.
          window.setTimeout(() => setWatchersOpen(true), 250)
        }}
      />
      {isCreatorView && (
        <WatchersSheet open={watchersOpen} onClose={() => setWatchersOpen(false)} pactId={Number(pact?.id)} mediaLocked={Boolean(pact?.media_locked)} watchPrice={pact?.watch_price ?? null} watchAutoApprove={Boolean(pact?.watch_auto_approve)} inCircle={pact?.circle_id != null} />
      )}
      {scrub && (
        <BodyPortal>
          <div
            className="pointer-events-none fixed z-[80] -translate-x-1/2 -translate-y-full rounded-full bg-[var(--navy)] px-3.5 py-1.5 text-[12.5px] font-extrabold text-white shadow-[0_6px_18px_rgba(0,0,0,0.25)]"
            style={{ left: scrub.x, top: scrub.top - 8 }}
            aria-hidden="true"
          >
            {slot(scrub.day, weeklyPact)}
            {!weeklyPact && story[scrub.day - 1]?.date ? ` · ${dayDate(story[scrub.day - 1].date)}` : ''}
          </div>
        </BodyPortal>
      )}
      {videoInput && (
        <BodyPortal>
          <StoryVideoSheet
            open={videoOpen}
            onClose={() => setVideoOpen(false)}
            input={videoInput}
            link={shareUrl(`/pacts/${pact.id}`)}
            privatePact={pact?.visibility !== 'public' || Boolean(pact?.media_locked)}
          />
        </BodyPortal>
      )}
      <DayShareSheet open={shareOpen} onClose={() => setShareOpen(false)} link={dayLink} dayCard={dayCard} thenNow={thenNow} onSharePact={() => void sharePact()} />
      <DayNoteSheet
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        pactId={Number(pact?.id)}
        day={shownDay}
        weekly={weeklyPact}
        initial={myNote}
        onSaved={() => void dayNotes.refetch()}
      />
      <PactDaysSheet
        open={daysOpen}
        onClose={() => setDaysOpen(false)}
        story={story}
        tiles={strip ?? []}
        mine={isCreatorView}
        weekly={weeklyPact}
        name={creatorName.split(' ')[0] || 'they'}
        selected={shownDay}
        // The photo opens once the sheet has gone, or the sheet's own step back would close it.
        onPick={(d) => (presentationEnded ? closeThenNavigate(() => setDaysOpen(false), () => selectDay({ day: d })) : selectDay({ day: d }))}
        feelings={perDay.feelings}
        metrics={perDay.metrics}
        unit={unit}
      />
      <style>{`
        .pact-day-flash { animation: pact-day-flash 900ms cubic-bezier(.2,.8,.2,1) both }
        @keyframes pact-day-flash { 0% { opacity: 0; transform: scale(.92) } 18% { opacity: 1; transform: none } 70% { opacity: 1 } 100% { opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { .pact-day-flash { animation-duration: 1ms; opacity: 0 } }
      `}</style>
      {textActions.sheets}
      {editingNote && <EditNoteSheet pactId={Number(pact.id)} target={editingNote} weekly={weeklyPact} onClose={() => setEditingNote(null)} />}
      {viewerOpen && current && (
        <MomentViewer
          moments={orderedMoments}
          startIndex={Math.max(0, orderedMoments.findIndex((moment) => moment.id === current.id))}
          pactId={Number(pact.id)}
          title={pact?.title}
          likeCount={Number(pact?.like_count ?? 0)}
          liked={Boolean(pact?.is_liked_by_me)}
          totalDays={total}
          weekly={weeklyPact}
          commentCount={commentsShown}
          onClose={() => setViewerOpen(false)}
          onIndexChange={(index) => {
            setActiveIndex(index)
            setSelectedTextId(null)
            setSelectedDay(orderedMoments[index]?.day ?? null)
            setSelectedMomentId(orderedMoments[index]?.id ?? null)
          }}
          onComment={() => openComments(true)}
        />
      )}
    </main>
  )
}
