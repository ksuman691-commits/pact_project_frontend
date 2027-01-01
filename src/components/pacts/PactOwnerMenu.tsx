'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CalendarDays, CalendarPlus, Download, Hash, Lock, LogOut, MoreHorizontal, Pencil, Share, Trash2, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import ConfirmModal from '@/components/ConfirmModal'
import { SettingsButton, SettingsInfo, SettingsSwitch } from '@/components/profile/SettingsGroup'
import Sheet, { SheetButton, SheetGroup, SheetTiles, SheetTitle, sheetInput, sheetLabel, type SheetTile } from '@/components/ui/Sheet'
import { joinRequestService, pactService, suggestionService } from '@/services/api'
import { downloadIcs, googleCalendarUrl } from '@/lib/calendar'
import { cleanTopic } from '@/lib/topics'
import { pactDates, sayDates } from '@/lib/pactDates'
import { queryKeys } from '@/lib/queryKeys'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import PactEditForms, { extendTitle, isPaidPact, pactEditLabel, serverReason, type PactEditView } from '@/components/pacts/PactEditForms'
import { lengthOf } from '@/lib/pactRhythm'
import { perOf, slotOf } from '@/lib/pactWhen'

type PactLike = {
  id: number | string
  title?: string
  description?: string | null
  status?: string
  media_locked?: boolean
  watch_price?: number | null
  /** How many others joined; the server tells only the creator. */
  joined_others?: number | null
  current_day?: number | null
  total_days?: number | null
  duration_days?: number | null
  end_date?: string | null
  start_date?: string | null
  proof_submission_frequency?: string | null
  visibility?: string | null
  topics?: string[] | null
  allow_joins?: boolean | null
}

type SheetName = null | 'menu' | PactEditView | 'calendar' | 'topics'

/**
 * The "⋯" menu on a pact.
 * Creator: Edit, Topics, joiners, Dates, Add days, Delete. Someone who joined: Leave.
 * Paid pacts (people paid to watch) keep what people paid for: title typo fixes only, no extending,
 * no deleting. The server has the final say and its message is shown as-is.
 */
export default function PactOwnerMenu({ pact, role = 'creator', onDark = false, onShare, onVideo, post }: { pact: PactLike; role?: 'creator' | 'member'; /** White glass button for use over a photo. */ onDark?: boolean; onShare?: () => void; /** Save as video, when there is something to make one from. */ onVideo?: () => void; /** Rows about the photo or text on screen: edit it, and so on. */ post?: ((close: () => void) => ReactNode) | null }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [sheet, setSheet] = useState<SheetName>(null)
  const [confirming, setConfirming] = useState<null | 'delete' | 'leave'>(null)
  const [busy, setBusy] = useState(false)
  const per = perOf(pact)
  const addTitle = extendTitle(pact)
  const [time, setTime] = useState('07:00')
  const [topicList, setTopicList] = useState<string[]>(Array.isArray(pact.topics) ? pact.topics : [])
  const [topicDraft, setTopicDraft] = useState('')

  const pactId = Number(pact.id)
  const isPaid = isPaidPact(pact)
  // A pact that hasn't started yet is running too: it has no current day, but it hasn't ended.
  const dates = pactDates(pact)
  const running = (pact.status ?? 'active') === 'active' && (pact.current_day != null || (dates != null && !dates.started))
  const others = Number(pact.joined_others ?? 0)
  const total = Number(pact.total_days ?? pact.duration_days ?? 0)

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.pacts.detail(pactId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.pacts.all }),
      queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
      queryClient.invalidateQueries({ queryKey: ['me-today'] }),
    ])

  const run = async (work: () => Promise<unknown>, done: string, fallback: string) => {
    setBusy(true)
    try {
      await work()
      await refresh()
      toast.success(done)
      setSheet(null)
      return true
    } catch (error: any) {
      toast.error(serverReason(error, fallback))
      return false
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await pactService.remove(pactId)
      queryClient.removeQueries({ queryKey: queryKeys.pacts.detail(pactId) })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.feed.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacts.all }),
        queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
        queryClient.invalidateQueries({ queryKey: ['my-watching'] }),
      ])
      toast.success('Pact deleted')
      // The question's Back step has to land before the page changes, or it cancels it.
      closeThenNavigate(() => setConfirming(null), () => router.replace('/pacts'))
    } catch (error: any) {
      toast.error(serverReason(error, "Couldn't delete this pact. Try again."))
      setBusy(false)
      setConfirming(null)
      setSheet(null)
    }
  }

  const leave = async () => {
    const ok = await run(() => joinRequestService.leavePact(pactId), 'You left this pact', "Couldn't leave this pact. Try again.")
    if (ok) closeThenNavigate(() => setConfirming(null), () => router.replace('/pacts'))
    else setConfirming(null)
  }

  // One at a time: a question or a form takes the menu's place, never on top of it.
  const ask = (question: 'delete' | 'leave') => {
    setSheet(null)
    setConfirming(question)
  }
  const day = pact.current_day != null && total ? slotOf(Number(pact.current_day), total, perOf(pact)) : null
  const open = pact.allow_joins !== false
  const tiles: SheetTile[] = [
    ...(role === 'creator' ? [{ icon: <Pencil strokeWidth={2} />, label: 'Edit', onClick: () => setSheet('edit') }] : []),
    ...(running ? [{ icon: <CalendarClock strokeWidth={2} />, label: 'Calendar', onClick: () => setSheet('calendar') }] : []),
    ...(onShare ? [{ icon: <Share strokeWidth={2} />, label: 'Share', onClick: () => { setSheet(null); onShare() } }] : []),
  ]

  return (
    <>
      <button
        type="button"
        onClick={() => setSheet('menu')}
        aria-label="Pact options"
        className={`ml-auto flex size-11 shrink-0 items-center justify-center rounded-full ${onDark ? 'text-white' : 'text-[var(--ink)]'}`}
        style={onDark ? { background: 'var(--cp-glass, rgba(0,0,0,0.32))', backdropFilter: 'blur(8px)' } : undefined}
      >
        <MoreHorizontal className="size-5" strokeWidth={2} aria-hidden="true" />
      </button>

      <Sheet
        open={sheet !== null}
        onClose={() => setSheet(null)}
        locked={busy}
        label={sheet === 'edit' || sheet === 'dates' || sheet === 'extend' ? pactEditLabel(pact, sheet) : sheet === 'calendar' ? 'Add to calendar' : sheet === 'topics' ? 'Topics' : 'Pact options'}
      >
        {sheet === 'menu' && (
          <>
            <SheetTitle sub={day ?? undefined}>{pact.title || 'This pact'}</SheetTitle>
            {tiles.length > 0 && <SheetTiles tiles={tiles} />}
            {post && <SheetGroup>{post(() => setSheet(null))}</SheetGroup>}
            {role === 'creator' && (
              <SheetGroup>
                <SettingsButton icon={<Hash />} title="Topics" sub={topicList.length ? topicList.map((t) => `#${t}`).join(' ') : undefined} value={topicList.length ? undefined : 'Add'} arrow onClick={() => setSheet('topics')} />
                {onVideo && <SettingsButton icon={<Download />} title="Save as video" arrow onClick={() => closeThenNavigate(() => setSheet(null), onVideo)} />}
                {running && (
                  <SettingsSwitch
                    icon={<Users />}
                    title="Let people join"
                    on={open}
                    busy={busy}
                    onToggle={() => void run(() => pactService.update(pactId, { allow_joins: !open }), open ? 'Closed to new joiners' : 'Open: people can do it with you', "Couldn't change that. Try again.")}
                  />
                )}
                {!running ? (
                  <SettingsInfo icon={<CalendarPlus />} title={addTitle} sub="This pact has ended. Start a new one to keep going." />
                ) : isPaid ? (
                  <SettingsInfo icon={<CalendarDays />} title="Dates" sub="People paid to watch this pact as it is, so its dates stay." value={<Lock className="size-4" aria-hidden="true" />} />
                ) : (
                  <>
                    {dates && <SettingsButton icon={<CalendarDays />} title="Dates" value={sayDates(dates.start, dates.last)} arrow onClick={() => setSheet('dates')} />}
                    <SettingsButton icon={<CalendarPlus />} title={addTitle} value={total ? lengthOf(total, per) : undefined} arrow onClick={() => setSheet('extend')} />
                  </>
                )}
              </SheetGroup>
            )}
            <SheetGroup>
              {role === 'member' ? (
                <SettingsButton icon={<LogOut />} title="Leave pact" danger onClick={() => ask('leave')} />
              ) : isPaid ? (
                <SettingsInfo icon={<Trash2 />} title="Delete pact" sub="Paid pacts can't be deleted. People pay to watch them, so they stay up." value={<Lock className="size-4" aria-hidden="true" />} />
              ) : (
                <SettingsButton icon={<Trash2 />} title="Delete pact" danger onClick={() => ask('delete')} />
              )}
            </SheetGroup>
          </>
        )}

        {(sheet === 'edit' || sheet === 'dates' || sheet === 'extend') && <PactEditForms pact={pact} view={sheet} onDone={() => setSheet(null)} busy={busy} onBusy={setBusy} />}

        {sheet === 'calendar' && (
          <>
            <SheetTitle sub={`A reminder every ${{ week: 'week', month: '30 days', day: 'day' }[perOf(pact) || 'day']} until the pact ends. We never read your calendar.`}>Add to your calendar</SheetTitle>
            <SheetGroup>
              <label className="flex min-h-[60px] items-center justify-between gap-3 px-4 text-[14px] font-bold">
                Remind me at
                <input type="time" value={time} onChange={(e) => setTime(e.target.value || '07:00')} className="h-11 rounded-[12px] bg-[#E9EEF8] px-3 text-[14.5px] font-bold text-[var(--pacts-ink)]" />
              </label>
            </SheetGroup>
            <div className="flex flex-col gap-2">
              <a
                href={googleCalendarUrl(pact, time)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setSheet(null)}
                className="flex h-[52px] w-full items-center justify-center rounded-full bg-[var(--navy)] text-[14.5px] font-bold text-white"
              >
                Google Calendar
              </a>
              <SheetButton
                tone="quiet"
                onClick={() => {
                  downloadIcs(pact, time)
                  setSheet(null)
                }}
              >
                Apple, Outlook or other
              </SheetButton>
            </div>
          </>
        )}

        {sheet === 'topics' && (
          <form
            className="flex flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault()
              const extraTopic = cleanTopic(topicDraft)
              const next = [...topicList, ...(extraTopic && !topicList.includes(extraTopic) ? [extraTopic] : [])].slice(0, 3)
              void run(
                async () => {
                  const res = await suggestionService.setTopics(pactId, next)
                  setTopicList(res.data?.topics ?? next)
                  setTopicDraft('')
                },
                'Topics saved',
                "Couldn't save topics. Try again.",
              )
            }}
          >
            <SheetTitle sub={`Up to 3, in your own words.${pact.visibility === 'public' ? ' People doing the same thing find your pact by these.' : ' Only people who can see this pact see them.'}`}>Topics</SheetTitle>
            {topicList.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {topicList.map((t) => (
                  <button key={t} type="button" onClick={() => setTopicList((prev) => prev.filter((x) => x !== t))} aria-label={`Remove #${t}`} className="flex h-11 items-center gap-1.5 rounded-full bg-[var(--navy)] px-4 text-[13px] font-bold text-white">
                    #{t} <X className="size-4" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            {topicList.length < 3 && (
              <div>
                <label htmlFor="pact-topic-edit" className={sheetLabel}>Add a topic</label>
                <input
                  id="pact-topic-edit"
                  value={topicDraft}
                  onChange={(e) => setTopicDraft(e.target.value.slice(0, 32))}
                  onKeyDown={(e) => {
                    if (e.key === ',' || e.key === ' ') {
                      e.preventDefault()
                      const t = cleanTopic(topicDraft)
                      if (t && !topicList.includes(t)) setTopicList((prev) => [...prev, t].slice(0, 3))
                      setTopicDraft('')
                    }
                  }}
                  placeholder="#learntamil"
                  className={`${sheetInput} h-[52px] font-semibold`}
                />
              </div>
            )}
            <SheetButton type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save topics'}</SheetButton>
          </form>
        )}
      </Sheet>

      <ConfirmModal
        isOpen={confirming === 'delete'}
        onClose={() => setConfirming(null)}
        onConfirm={() => void remove()}
        title="Delete this pact?"
        description={`Its moments, comments and likes go for good.${others > 0 ? ` ${others} ${others === 1 ? 'person' : 'people'} joined, and they'll be told.` : ''}`}
        confirmLabel="Delete pact"
        cancelLabel="Keep it"
        destructive
        loading={busy}
      />
      <ConfirmModal
        isOpen={confirming === 'leave'}
        onClose={() => setConfirming(null)}
        onConfirm={() => void leave()}
        title="Leave this pact?"
        description="It's free within 3 days of joining. After that, days you've missed stay on your Circle Score, and leaving within a week of joining counts as quitting (−2)."
        confirmLabel="Leave pact"
        cancelLabel="Stay"
        destructive
        loading={busy}
      />
    </>
  )
}
