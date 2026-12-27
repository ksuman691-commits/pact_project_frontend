'use client'

import ProfileLink from '@/components/ProfileLink'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Lock, Send, Users, X } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from '@/components/Avatar'
import { chatService, type ChatMessage, type ChatPage, type ChatRoom } from '@/services/api'
import { usePactChat } from '@/hooks/usePactChat'
import ChatMessageSheet from './ChatMessageSheet'
import ChatPeopleSheet from './ChatPeopleSheet'
import { countsWeeks, slot } from '@/lib/pactWhen'

function dayLabel(m: ChatMessage, page: ChatPage) {
  const date = new Date(m.created_at)
  const when = date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  const total = page.pact.duration_days || 0
  if (m.day_number >= 1 && (!total || m.day_number <= total)) return `${slot(m.day_number, countsWeeks(page.pact))} · ${when}`
  if (m.day_number < 1) return `Day 0 · ${when}`
  return `After the pact · ${when}`
}

function errorText(error: any): string {
  const detail = error?.response?.data?.detail
  if (detail && typeof detail === 'object' && detail.code === 'removed_from_chat') return 'The creator removed you from this chat.'
  if (error?.response?.status === 404) return "This chat isn't available to you."
  return "Couldn't load the chat."
}

/** One pact chat room. Members' room: the people doing the pact. Watchers' room: the creator and approved watchers. */
export default function PactChatScreen({ pactId, room }: { pactId: number; room: ChatRoom }) {
  const queryClient = useQueryClient()
  const { data, isLoading, error, refetch } = usePactChat(pactId, room)
  const [older, setOlder] = useState<ChatMessage[]>([])
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean | null>(null)
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [sending, setSending] = useState(false)
  const [selected, setSelected] = useState<ChatMessage | null>(null)
  const [peopleOpen, setPeopleOpen] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const lastSeen = useRef(0)
  const holdTimer = useRef<number | null>(null)

  const messages = useMemo(() => {
    const seen = new Set<number>()
    return [...older, ...(data?.messages || [])].filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)))
  }, [older, data?.messages])
  const newest = messages.length ? messages[messages.length - 1].id : 0

  // Scroll to the newest message and mark it read.
  useEffect(() => {
    if (!newest || newest === lastSeen.current) return
    lastSeen.current = newest
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
    void chatService.read(pactId, room, newest).then(() => queryClient.invalidateQueries({ queryKey: ['my-chats'] }))
  }, [newest, pactId, room, queryClient])

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pact-chat', pactId, room] })

  const loadOlder = async () => {
    const first = messages[0]?.id
    if (!first) return
    const page = await chatService.get(pactId, room, first)
    setOlder((prev) => [...page.messages, ...prev])
    setHasMoreOlder(page.has_more)
  }

  const asking = !!data && room === 'watchers' && !data.is_creator && data.watchers_mode === 'questions'

  const send = async () => {
    const body = text.trim()
    if (!body || sending || !data) return
    setSending(true)
    try {
      await chatService.send(pactId, { room, body, kind: asking ? 'question' : 'text', reply_to_id: replyTo?.id ?? null })
      setText('')
      setReplyTo(null)
      await refresh()
    } catch (e: any) {
      const detail = e?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : "Couldn't send. Try again.")
    } finally {
      setSending(false)
    }
  }

  const react = async (m: ChatMessage, emoji: string) => {
    const mine = m.reactions.find((r) => r.mine)
    try {
      await chatService.react(m.id, mine?.emoji === emoji ? null : emoji)
      await refresh()
    } catch {
      toast.error("Couldn't react. Try again.")
    }
  }

  const startHold = (m: ChatMessage) => {
    if (m.state !== 'ok') return
    holdTimer.current = window.setTimeout(() => setSelected(m), 420)
  }
  const endHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    holdTimer.current = null
  }

  if (isLoading) return <div className="min-h-[100dvh] bg-[var(--paper)]" aria-busy="true" />
  if (error || !data) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[var(--paper)] px-8 text-center">
        <p className="text-[14.5px] font-bold">{errorText(error)}</p>
        <div className="flex gap-2">
          <Link href={`/pacts/${pactId}`} className="flex h-11 items-center rounded-full border border-[var(--line)] px-5 text-[13px] font-bold">Back to the pact</Link>
          {(error as any)?.response?.status >= 500 && (
            <button type="button" onClick={() => refetch()} className="h-11 rounded-full bg-[var(--navy)] px-5 text-[13px] font-bold text-white">Try again</button>
          )}
        </div>
      </div>
    )
  }

  const title = room === 'watchers' ? 'Watchers’ room' : 'Pact chat'
  const creatorFirst = (messages.find((m) => m.is_creator)?.user.name || 'the creator').split(' ')[0]
  const placeholder = asking ? `Ask ${creatorFirst} a question…` : room === 'watchers' ? 'Message the watchers…' : 'Message the pact…'

  return (
    <div className="flex h-[100dvh] flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className={`flex items-center gap-2 border-b px-1 py-2 ${room === 'watchers' ? 'border-transparent bg-[var(--navy)] text-white' : 'border-[var(--line)] bg-[var(--card)]'}`}>
        <Link href={`/pacts/${pactId}`} aria-label="Back to the pact" className="flex size-11 items-center justify-center">
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[14.5px] font-extrabold tracking-[-0.005em]">
            {title}
            {room === 'watchers' && <span className="rounded-full bg-[var(--dare,#E9EEF8)] px-1.5 py-px text-[10.5px] font-extrabold text-[var(--ink)]">PAID</span>}
          </p>
          <p className={`truncate text-[12.5px] font-semibold ${room === 'watchers' ? 'text-white/75' : 'text-[var(--muted)]'}`}>
            {data.pact.title} · {data.people} {data.people === 1 ? 'person' : 'people'}
          </p>
        </div>
        {data.is_creator && data.pact.rooms.length > 1 && (
          <Link
            href={`/pacts/${pactId}/chat?room=${room === 'members' ? 'watchers' : 'members'}`}
            className={`flex h-9 items-center rounded-full px-3 text-[12.5px] font-extrabold ${room === 'watchers' ? 'bg-white/15' : 'bg-[var(--navy)]/10 text-[var(--pacts-ink)]'}`}
          >
            {room === 'members' ? 'Watchers’ room' : 'Pact chat'}
          </Link>
        )}
        <button type="button" onClick={() => setPeopleOpen(true)} aria-label="People and settings" className="flex size-11 items-center justify-center">
          <Users className="size-5" aria-hidden="true" />
        </button>
      </header>

      <div ref={listRef} className="flex-1 overflow-y-auto px-3.5 py-3">
        <p className="mx-auto mb-3 flex w-fit items-center gap-1.5 rounded-xl bg-[#ECEEF2] px-3 py-1.5 text-[12px] font-bold text-[#3F4148]">
          <Lock className="size-3.5" aria-hidden="true" />
          {room === 'watchers' ? `Only ${creatorFirst} and the watchers see this room` : data.people === 1 ? 'Only you see this chat for now' : `Only the ${data.people} people in this pact see this chat`}
        </p>

        {data.pinned && (
          <div className="mb-3 rounded-2xl bg-white px-3 py-2.5 shadow-[inset_0_0_0_0.75px_#E9EEF8]">
            <p className="text-[11.5px] font-extrabold tracking-wide text-[#243B70]">Pinned</p>
            <p className="mt-1 text-[13px] font-semibold leading-snug">{data.pinned.body}</p>
          </div>
        )}

        {(hasMoreOlder ?? data.has_more) && (
          <button type="button" onClick={() => void loadOlder()} className="mx-auto mb-3 flex h-9 items-center rounded-full border border-[var(--line)] px-4 text-[12.5px] font-bold">
            Load earlier
          </button>
        )}

        {messages.length === 0 && (
          <p className="mt-10 text-center text-[13px] text-[var(--muted)]">
            {data.closed ? 'Nobody wrote here.' : asking ? `Ask ${creatorFirst} something. One question a day.` : 'Say the first thing.'}
          </p>
        )}

        <ol className="flex flex-col gap-2">
          {messages.map((m, i) => {
            const prev = messages[i - 1]
            const newDay = !prev || prev.day_number !== m.day_number
            const showName = !m.is_mine && (newDay || prev?.user.id !== m.user.id)
            const gone = m.state !== 'ok'
            return (
              <li key={m.id} className="flex flex-col">
                {newDay && <p className="my-2 self-center text-[12.5px] font-bold text-[var(--muted)]">{dayLabel(m, data)}</p>}
                <div className={`flex items-end gap-2 ${m.is_mine ? 'justify-end' : ''}`}>
                  {!m.is_mine && (
                    showName && m.user.username ? (
                      // Their photo opens their profile.
                      <Link href={`/profile/${encodeURIComponent(m.user.username)}`} aria-label={`Open ${m.user.name}'s profile`} className="shrink-0 rounded-full">
                        <Avatar name={m.user.name} avatarUrl={m.user.avatar_url} onFire={m.user.on_fire} size={28} />
                      </Link>
                    ) : (
                      <span className={showName ? '' : 'invisible'}>
                        <Avatar name={m.user.name} avatarUrl={m.user.avatar_url} onFire={m.user.on_fire} size={28} />
                      </span>
                    )
                  )}
                  <div className={`flex max-w-[78%] flex-col ${m.is_mine ? 'items-end' : 'items-start'}`}>
                    {showName && (
                      <p className="mb-0.5 ml-2.5 flex items-center gap-1 text-[11.5px] font-extrabold text-[var(--navy)]">
                        <ProfileLink username={m.user.username}>{m.user.name.split(' ')[0]}</ProfileLink>
                        {m.is_creator && room === 'watchers' && <span className="rounded bg-[#E9EEF8] px-1 text-[10.5px] text-[#243B70]">Creator</span>}
                      </p>
                    )}
                    <button
                      type="button"
                      onPointerDown={() => startHold(m)}
                      onPointerUp={endHold}
                      onPointerLeave={endHold}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        if (!gone) setSelected(m)
                      }}
                      aria-label={gone ? 'Message not shown' : `Message from ${m.is_mine ? 'you' : m.user.name}. Press and hold for options.`}
                      className={`select-text rounded-[18px] px-3 py-2 text-left text-[13px] leading-snug ${
                        gone
                          ? 'bg-transparent italic text-[var(--muted)] shadow-[inset_0_0_0_0.75px_var(--line)]'
                          : m.is_mine
                            ? 'rounded-br-md bg-[var(--navy)] text-white'
                            : 'rounded-bl-md bg-white'
                      }`}
                    >
                      {!gone && m.kind === 'question' && (
                        <span className={`mb-1 block text-[12.5px] font-bold ${m.is_mine ? 'text-white/80' : 'text-[var(--muted)]'}`}>
                          Question{m.answered ? ' · answered' : ''}
                        </span>
                      )}
                      {!gone && m.kind === 'moment' && (
                        <span className={`mb-1 block rounded-lg px-2 py-1 text-[12px] font-bold ${m.is_mine ? 'bg-white/15' : 'bg-[var(--paper)] text-[#3F4148]'}`}>
                          Replying to a {slot(m.day_number, countsWeeks(data?.pact))} moment
                        </span>
                      )}
                      {!gone && m.reply_to && (
                        <span className={`mb-1 block rounded-lg border-l-2 px-2 py-1 text-[12.5px] ${m.is_mine ? 'border-white/60 bg-white/15' : 'border-[var(--navy)] bg-[var(--paper)]'}`}>
                          <b>{m.reply_to.name.split(' ')[0]}</b> {m.reply_to.body || 'Message deleted'}
                        </span>
                      )}
                      {m.state === 'deleted' ? 'Message deleted' : m.state === 'removed' ? 'Removed by the creator' : m.state === 'hidden' ? 'Hidden after reports' : <span className="whitespace-pre-wrap break-words">{m.body}</span>}
                    </button>
                    {m.reactions.length > 0 && (
                      <div className="-mt-1.5 flex gap-1 px-1">
                        {m.reactions.map((r) => (
                          <button
                            key={r.emoji}
                            type="button"
                            disabled={data.closed}
                            onClick={() => void react(m, r.emoji)}
                            aria-label={`${r.emoji} ${r.count}${r.mine ? ', yours' : ''}`}
                            className={`flex h-7 items-center gap-0.5 rounded-full px-2 text-[12.5px] font-extrabold ${r.mine ? 'bg-[var(--navy)]/15 shadow-[0_0_0_0.75px_var(--navy)]' : 'bg-[var(--card)] shadow-[0_0_0_0.75px_var(--line)]'}`}
                          >
                            {r.emoji} {r.count}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      {data.closed ? (
        <footer className="border-t border-[var(--line)] bg-[var(--card)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">
          <p className="flex gap-2.5 text-[12.5px] font-semibold leading-snug text-[#3F4148]">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <b className="text-[var(--ink)]">This chat is closed.</b> It stays here, read-only, for the people in it. It doesn’t carry over to a new pact.
            </span>
          </p>
        </footer>
      ) : (
        <footer className="border-t border-[var(--line)] bg-[var(--card)] px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          {replyTo && (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-[var(--paper)] px-3 py-2 text-[12.5px]">
              <span className="min-w-0 flex-1 truncate">
                Replying to <b>{replyTo.user.name.split(' ')[0]}</b>: {replyTo.body}
              </span>
              <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="flex size-9 items-center justify-center">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
          {!data.can_post && !asking ? (
            <p className="px-2 py-2.5 text-center text-[12.5px] font-semibold text-[var(--muted)]">{data.post_hint || 'You can read this room.'}</p>
          ) : (
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void send()
              }}
            >
              <label className="flex min-h-[46px] flex-1 items-center rounded-[23px] bg-white px-3.5 shadow-[inset_0_0_0_0.75px_var(--line)]">
                <span className="sr-only">{placeholder}</span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, 1000))}
                  rows={1}
                  placeholder={data.can_post ? placeholder : data.post_hint || placeholder}
                  disabled={!data.can_post}
                  enterKeyHint="send"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void send()
                    }
                  }}
                  className="max-h-32 w-full resize-none bg-transparent py-3 text-[16px] leading-snug outline-none placeholder:text-[#6B7079] disabled:opacity-70"
                />
              </label>
              <button type="submit" disabled={!text.trim() || sending || !data.can_post} aria-label="Send" className="flex size-[46px] shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-white disabled:opacity-50">
                <Send className="size-5" aria-hidden="true" />
              </button>
            </form>
          )}
          {asking && data.can_post && <p className="mt-1.5 px-2 text-[11.5px] font-semibold text-[var(--muted)]">1 question a day. {creatorFirst} picks what to answer.</p>}
        </footer>
      )}

      <ChatMessageSheet
        message={selected}
        page={data}
        onClose={() => setSelected(null)}
        onReply={(m) => {
          setReplyTo(m)
          setSelected(null)
        }}
        onReact={(m, emoji) => {
          setSelected(null)
          void react(m, emoji)
        }}
        onChanged={() => void refresh()}
      />
      <ChatPeopleSheet open={peopleOpen} page={data} onClose={() => setPeopleOpen(false)} onChanged={() => void refresh()} />
    </div>
  )
}
