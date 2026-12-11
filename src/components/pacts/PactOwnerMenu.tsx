'use client'

import { useEffect, useState } from 'react'
import BodyPortal from '@/components/BodyPortal'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CalendarPlus, Hash, Lock, LogOut, MoreHorizontal, Pencil, Trash2, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import ConfirmModal from '@/components/ConfirmModal'
import { joinRequestService, pactService, suggestionService } from '@/services/api'
import { downloadIcs, googleCalendarUrl } from '@/lib/calendar'
import { cleanTopic } from '@/lib/topics'
import { queryKeys } from '@/lib/queryKeys'
import { useBackToClose } from '@/hooks/useBackToClose'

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

type Sheet = null | 'menu' | 'edit' | 'extend' | 'calendar' | 'topics'
const EXTEND_OPTIONS = [7, 14, 21, 30]

function serverReason(error: any, fallback: string): string {
  return error?.response?.data?.detail && typeof error.response.data.detail === 'string' ? error.response.data.detail : fallback
}

function addDays(iso: string | null | undefined, days: number): string | null {
  if (!iso) return null
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d.getTime())) return null
  d.setDate(d.getDate() + days)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/**
 * The "⋯" menu on a pact.
 * Creator: Edit, Extend, Delete. Someone who joined: Leave.
 * Paid pacts (people paid to watch) keep what people paid for: title typo fixes only, no extending,
 * no deleting. The server has the final say and its message is shown as-is.
 */
export default function PactOwnerMenu({ pact, role = 'creator', onDark = false }: { pact: PactLike; role?: 'creator' | 'member'; /** White glass button for use over a photo. */ onDark?: boolean }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [confirming, setConfirming] = useState<null | 'delete' | 'leave'>(null)
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState(pact.title ?? '')
  const [details, setDetails] = useState(pact.description ?? '')
  const [extra, setExtra] = useState(7)
  const [time, setTime] = useState('07:00')
  const [topicList, setTopicList] = useState<string[]>(Array.isArray(pact.topics) ? pact.topics : [])
  const [topicDraft, setTopicDraft] = useState('')

  const pactId = Number(pact.id)
  const isPaid = Boolean(pact.media_locked && pact.watch_price)
  const running = (pact.status ?? 'active') === 'active' && pact.current_day != null
  const others = Math.max(Number(pact.join_count ?? 0) - 1, 0)
  const total = Number(pact.total_days ?? pact.duration_days ?? 0)

  useBackToClose(sheet !== null, () => setSheet(null))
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
    void run(() => pactService.extend(pactId, extra), `Extended by ${extra} days`, "Couldn't extend this pact. Try again.")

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
      router.replace('/pacts')
    } catch (error: any) {
      toast.error(serverReason(error, "Couldn't delete this pact. Try again."))
      setBusy(false)
      setConfirming(null)
      setSheet(null)
    }
  }

  const leave = async () => {
    const ok = await run(() => joinRequestService.leavePact(pactId), 'You left this pact', "Couldn't leave this pact. Try again.")
    setConfirming(null)
    if (ok) router.replace('/pacts')
  }

  const row = 'flex min-h-12 w-full items-center gap-3 py-2 text-left text-[16px] font-extrabold'
  const lockedRow = (Icon: any, label: string, why: string) => (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 size-5 shrink-0 text-[var(--muted)]" strokeWidth={2} aria-hidden="true" />
      <div>
        <p className="text-[16px] font-extrabold text-[var(--muted)]">{label}</p>
        <p className="mt-0.5 text-[13.5px] leading-[1.45] text-[var(--muted)]">{why}</p>
      </div>
    </div>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => setSheet('menu')}
        aria-label="Pact options"
        className={`ml-auto flex size-11 shrink-0 items-center justify-center rounded-full ${onDark ? 'text-white' : 'text-[var(--ink)]'}`}
        style={onDark ? { background: 'rgba(0,0,0,0.32)', backdropFilter: 'blur(8px)' } : undefined}
      >
        <MoreHorizontal className="size-5" strokeWidth={2} aria-hidden="true" />
      </button>

      {/* Sheets and confirms go to <body>: drawn inside the photo's layer they sat under the
          bottom nav, and the photo's press-and-hold would catch taps on them. */}
      {(sheet || confirming) && (
        <BodyPortal>
          {sheet && (
            <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={sheet === 'edit' ? 'Edit pact' : sheet === 'extend' ? 'Extend pact' : sheet === 'calendar' ? 'Add to calendar' : sheet === 'topics' ? 'Topics' : 'Pact options'}>
              <button type="button" aria-label="Close" onClick={() => setSheet(null)} className="absolute inset-0 cursor-default" style={{ background: 'rgba(23,24,29,0.52)' }} />
              <div className="relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[22px] bg-[var(--card)] px-6 pt-3 text-[var(--ink)]" style={{ boxShadow: '0 -12px 30px -12px rgba(23,24,29,0.35)', paddingBottom: 'max(2rem, calc(env(safe-area-inset-bottom) + 1rem))' }}>
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--seat-border)]" aria-hidden="true" />

                {sheet === 'menu' && running && (
                  <button type="button" onClick={() => setSheet('calendar')} className={row}>
                    <CalendarClock className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    Add to calendar
                  </button>
                )}

                {sheet === 'menu' && role === 'member' && (
                  <button type="button" onClick={() => setConfirming('leave')} className={row} style={{ color: '#B3261E' }}>
                    <LogOut className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    Leave pact
                  </button>
                )}

                {sheet === 'menu' && role === 'creator' && (
                  <>
                    <button type="button" onClick={() => setSheet('edit')} className={row}>
                      <Pencil className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      Edit title and details
                    </button>
                    <button type="button" onClick={() => setSheet('topics')} className={row}>
                      <Hash className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      Topics{topicList.length ? ` · ${topicList.map((t) => `#${t}`).join(' ')}` : ''}
                    </button>
                    {running && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => pactService.update(pactId, { allow_joins: pact.allow_joins === false }),
                            pact.allow_joins === false ? 'Open: people can do it with you' : 'Closed to new joiners',
                            "Couldn't change that. Try again.",
                          )
                        }
                        className={row}
                      >
                        <Users className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                        {pact.allow_joins === false ? 'Let people do it with you' : 'Stop new people joining'}
                      </button>
                    )}
                    {!running
                      ? lockedRow(CalendarPlus, 'Extend', 'This pact has ended. Start a new one to keep going.')
                      : isPaid
                        ? lockedRow(CalendarPlus, 'Extend', 'People paid to watch this pact as it is, so its length stays.')
                        : (
                          <button type="button" onClick={() => setSheet('extend')} className={row}>
                            <CalendarPlus className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                            Extend
                          </button>
                        )}
                    {isPaid ? (
                      lockedRow(Lock, 'Delete pact', "Paid pacts can't be deleted. People pay to watch them, so they stay up.")
                    ) : (
                      <button type="button" onClick={() => setConfirming('delete')} className={row} style={{ color: '#B3261E' }}>
                        <Trash2 className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                        Delete pact
                      </button>
                    )}
                  </>
                )}

                {sheet === 'edit' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      saveEdit()
                    }}
                  >
                    <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">Edit pact</h2>
                    {isPaid && <p className="mt-1 text-[13px] leading-[1.45] text-[var(--muted)]">People paid to watch this pact, so you can fix small typos in the title only.</p>}
                    <label className="mt-4 block text-[13px] font-bold text-[var(--muted)]" htmlFor="pact-title">Title</label>
                    <input id="pact-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="mt-1.5 h-12 w-full rounded-2xl border border-[var(--hairline)] bg-white px-3.5 text-[16px] font-semibold" />
                    <label className="mt-3 block text-[13px] font-bold text-[var(--muted)]" htmlFor="pact-details">Details</label>
                    <textarea
                      id="pact-details"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      disabled={isPaid}
                      rows={3}
                      placeholder="What counts, the rule, anything that helps people keep you honest"
                      className="mt-1.5 w-full resize-none rounded-2xl border border-[var(--hairline)] bg-white px-3.5 py-3 text-[16px] disabled:opacity-60"
                    />
                    <button type="submit" disabled={busy} className="mt-4 h-12 w-full rounded-full bg-[var(--navy)] text-[15px] font-extrabold text-white disabled:opacity-60">
                      {busy ? 'Saving…' : 'Save'}
                    </button>
                  </form>
                )}

                {sheet === 'calendar' && (
                  <div>
                    <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">Add to your calendar</h2>
                    <p className="mt-1 text-[13.5px] text-[var(--muted)]">A reminder every {pact.proof_submission_frequency === 'weekly' ? 'week' : 'day'} until the pact ends, with a link back here. We never read your calendar.</p>
                    <label htmlFor="pact-time" className="mt-4 block text-[13px] font-bold text-[var(--muted)]">At</label>
                    <input id="pact-time" type="time" value={time} onChange={(e) => setTime(e.target.value || '07:00')} className="mt-1.5 h-12 w-full rounded-2xl border border-[var(--hairline)] bg-white px-3.5 text-[17px] font-bold" />
                    <a
                      href={googleCalendarUrl(pact, time)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setSheet(null)}
                      className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-[var(--navy)] text-[15px] font-extrabold text-white"
                    >
                      Google Calendar
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        downloadIcs(pact, time)
                        setSheet(null)
                      }}
                      className="mt-2 flex h-12 w-full items-center justify-center rounded-full border border-[var(--hairline)] bg-white text-[15px] font-extrabold"
                    >
                      Apple, Outlook or other (.ics)
                    </button>
                  </div>
                )}

                {sheet === 'topics' && (
                  <form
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
                    <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">Topics</h2>
                    <p className="mt-1 text-[13.5px] text-[var(--muted)]">
                      Up to 3, in your own words.{pact.visibility === 'public' ? ' People doing the same thing find your pact by these.' : ' Only people who can see this pact see them.'}
                    </p>
                    {topicList.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {topicList.map((t) => (
                          <button key={t} type="button" onClick={() => setTopicList((prev) => prev.filter((x) => x !== t))} aria-label={`Remove #${t}`} className="flex h-9 items-center gap-1 rounded-full bg-[var(--navy)] px-3 text-[13.5px] font-bold text-white">
                            #{t} <X className="size-3.5" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                    {topicList.length < 3 && (
                      <>
                        <label htmlFor="pact-topic-edit" className="mt-3 block text-[13px] font-bold text-[var(--muted)]">Add a topic</label>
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
                          className="mt-1.5 h-12 w-full rounded-2xl border border-[var(--hairline)] bg-white px-3.5 text-[16px] font-semibold"
                        />
                      </>
                    )}
                    <button type="submit" disabled={busy} className="mt-4 h-12 w-full rounded-full bg-[var(--navy)] text-[15px] font-extrabold text-white disabled:opacity-60">
                      {busy ? 'Saving…' : 'Save topics'}
                    </button>
                  </form>
                )}

                {sheet === 'extend' && (
                  <div>
                    <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">Extend this pact</h2>
                    <p className="mt-1 text-[13.5px] text-[var(--muted)]">Keep going without starting over. Your streak and moments stay.</p>
                    <div className="mt-4 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Days to add">
                      {EXTEND_OPTIONS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={extra === n}
                          onClick={() => setExtra(n)}
                          className={`h-11 rounded-full text-[14px] font-extrabold ${extra === n ? 'bg-[var(--ink)] text-white' : 'border border-[var(--hairline)] bg-white'}`}
                        >
                          +{n}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-[13.5px] font-semibold">
                      {total ? `${total} → ${total + extra} days` : `+${extra} days`}
                      {addDays(pact.end_date, extra) ? ` · now ends ${addDays(pact.end_date, extra)}` : ''}
                    </p>
                    <button type="button" onClick={saveExtend} disabled={busy} className="mt-4 h-12 w-full rounded-full bg-[var(--navy)] text-[15px] font-extrabold text-white disabled:opacity-60">
                      {busy ? 'Extending…' : `Add ${extra} days`}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <ConfirmModal
            isOpen={confirming === 'delete'}
            onClose={() => (busy ? undefined : setConfirming(null))}
            onConfirm={() => void remove()}
            title="Delete this pact?"
            description={`"${pact.title ?? 'This pact'}" and all its moments, comments and likes will be gone for good.${
              others > 0 ? ` ${others} ${others === 1 ? 'person' : 'people'} joined, and they'll be told.` : ''
            }`}
            confirmLabel="Delete pact"
            destructive
            loading={busy}
          />
          <ConfirmModal
            isOpen={confirming === 'leave'}
            onClose={() => (busy ? undefined : setConfirming(null))}
            onConfirm={() => void leave()}
            title="Leave this pact?"
            description="Leaving within 3 days of joining is free. After that, days you've missed stay on your CP Score, and leaving within a week of joining counts as quitting (−2)."
            confirmLabel="Leave pact"
            destructive
            loading={busy}
          />
        </BodyPortal>
      )}
    </>
  )
}
