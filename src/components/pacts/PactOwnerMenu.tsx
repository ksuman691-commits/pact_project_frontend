'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CalendarPlus, Download, Hash, Lock, LogOut, MoreHorizontal, Pencil, Share, Trash2, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import ConfirmModal from '@/components/ConfirmModal'
import { SettingsButton, SettingsInfo, SettingsSwitch } from '@/components/profile/SettingsGroup'
import Sheet, { SheetButton, SheetGroup, SheetTiles, SheetTitle, sheetInput, sheetLabel, type SheetTile } from '@/components/ui/Sheet'
import { joinRequestService, pactService, suggestionService } from '@/services/api'
import { downloadIcs, googleCalendarUrl } from '@/lib/calendar'
import { cleanTopic } from '@/lib/topics'
import { lastDayOn } from '@/lib/pactEnded'
import { queryKeys } from '@/lib/queryKeys'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { spanOf } from '@/lib/finishRule'
import { lengthOf } from '@/lib/pactRhythm'
import { perOf, slotOf } from '@/lib/pactWhen'

type PactLike = {
  id: number | string
  title?: string
  description?: string | null
  status?: string
  media_locked?: boolean
  watch_price?: number | null
  join_count?: number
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

type SheetName = null | 'menu' | 'edit' | 'extend' | 'calendar' | 'topics'
/** What can be added, in days; a weekly or monthly pact grows by whole weeks or months. The server takes up to 90. */
const EXTEND_OPTIONS = { day: [7, 14, 21, 30], week: [7, 14, 28, 56], month: [30, 60, 90] }

function serverReason(error: any, fallback: string): string {
  return error?.response?.data?.detail && typeof error.response.data.detail === 'string' ? error.response.data.detail : fallback
}

/**
 * The "⋯" menu on a pact.
 * Creator: Edit, Topics, joiners, Add days, Delete. Someone who joined: Leave.
 * Paid pacts (people paid to watch) keep what people paid for: title typo fixes only, no extending,
 * no deleting. The server has the final say and its message is shown as-is.
 */
export default function PactOwnerMenu({ pact, role = 'creator', onDark = false, onShare, onVideo, post }: { pact: PactLike; role?: 'creator' | 'member'; /** White glass button for use over a photo. */ onDark?: boolean; onShare?: () => void; /** Save as video, when there is something to make one from. */ onVideo?: () => void; /** Rows about the photo or text on screen: edit it, and so on. */ post?: ((close: () => void) => ReactNode) | null }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [sheet, setSheet] = useState<SheetName>(null)
  const [confirming, setConfirming] = useState<null | 'delete' | 'leave'>(null)
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState(pact.title ?? '')
  const [details, setDetails] = useState(pact.description ?? '')
  const per = perOf(pact)
  const [extra, setExtra] = useState(EXTEND_OPTIONS[per || 'day'][0])
  const addTitle = per === 'month' ? 'Add months' : per ? 'Add weeks' : 'Add days'
  const [time, setTime] = useState('07:00')
  const [topicList, setTopicList] = useState<string[]>(Array.isArray(pact.topics) ? pact.topics : [])
  const [topicDraft, setTopicDraft] = useState('')

  const pactId = Number(pact.id)
  const isPaid = Boolean(pact.media_locked && pact.watch_price)
  const running = (pact.status ?? 'active') === 'active' && pact.current_day != null
  const others = Math.max(Number(pact.join_count ?? 0) - 1, 0)
  const total = Number(pact.total_days ?? pact.duration_days ?? 0)

  useEffect(() => {
    if (sheet === 'edit') {
      setTitle(pact.title ?? '')
      setDetails(pact.description ?? '')
    }
  }, [sheet, pact.title, pact.description])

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

  const saveEdit = () => {
    const nextTitle = title.trim()
    if (!nextTitle) return toast.error('A pact needs a title.')
    const body: Record<string, string> = {}
    if (nextTitle !== (pact.title ?? '').trim()) body.title = nextTitle
    if (!isPaid && details !== (pact.description ?? '')) body.description = details
    if (Object.keys(body).length === 0) return setSheet(null)
    void run(() => pactService.update(pactId, body), 'Pact updated', "Couldn't save. Try again.")
  }

  const saveExtend = () =>
    void run(() => pactService.extend(pactId, extra), `Extended by ${lengthOf(extra, per)}`, "Couldn't extend this pact. Try again.")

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
        label={sheet === 'edit' ? 'Edit pact' : sheet === 'extend' ? addTitle : sheet === 'calendar' ? 'Add to calendar' : sheet === 'topics' ? 'Topics' : 'Pact options'}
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
                  <SettingsInfo icon={<CalendarPlus />} title={addTitle} sub="People paid to watch this pact as it is, so its length stays." value={<Lock className="size-4" aria-hidden="true" />} />
                ) : (
                  <SettingsButton icon={<CalendarPlus />} title={addTitle} value={total ? lengthOf(total, per) : undefined} arrow onClick={() => setSheet('extend')} />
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

        {sheet === 'edit' && (
          <form
            className="flex flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault()
              saveEdit()
            }}
          >
            <SheetTitle sub={isPaid ? 'People paid to watch this pact, so you can fix small typos in the title only.' : undefined}>Edit pact</SheetTitle>
            <div>
              <label className={sheetLabel} htmlFor="pact-title">Title</label>
              <input id="pact-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={`${sheetInput} h-[52px] font-semibold`} />
            </div>
            <div>
              <label className={sheetLabel} htmlFor="pact-details">Details</label>
              <textarea
                id="pact-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                disabled={isPaid}
                rows={3}
                placeholder="What counts, the rule, anything that helps people keep you honest"
                className={`${sheetInput} resize-none py-3 leading-[1.4]`}
              />
            </div>
            <SheetButton type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</SheetButton>
          </form>
        )}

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

        {sheet === 'extend' && (
          <>
            <SheetTitle sub="Keep going without starting over. Your streak and moments stay.">{addTitle}</SheetTitle>
            <div className={`grid ${per === 'month' ? 'grid-cols-3' : 'grid-cols-4'} gap-2`} role="radiogroup" aria-label={`${addTitle.slice(4)} to add`}>
              {EXTEND_OPTIONS[per || 'day'].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={extra === n}
                  onClick={() => setExtra(n)}
                  className={`h-[60px] rounded-[18px] text-[16px] font-extrabold tabular-nums tracking-[-0.01em] ${extra === n ? 'bg-[var(--navy)] text-white' : 'border border-[var(--hairline)] bg-white'}`}
                >
                  +{n / spanOf(per)}
                </button>
              ))}
            </div>
            <p className="px-1 text-[13px] font-semibold">
              {total ? `${lengthOf(total, per)} → ${lengthOf(total + extra, per)}` : `+${lengthOf(extra, per)}`}
              {lastDayOn(pact.end_date, extra) ? ` · last day ${lastDayOn(pact.end_date, extra)}` : ''}
            </p>
            <SheetButton onClick={saveExtend} disabled={busy}>{busy ? 'Adding…' : `Add ${lengthOf(extra, per)}`}</SheetButton>
          </>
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
