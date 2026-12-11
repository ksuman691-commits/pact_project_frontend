'use client'

import { useState } from 'react'
import { Ban, Copy, Flag, Pin, Reply, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { blockService, chatService, type ChatMessage, type ChatPage } from '@/services/api'
import ChatSheet from './ChatSheet'

const REACTIONS = ['❤️', '🔥', '👏', '💪', '😂']
const REASONS: [string, string][] = [
  ['harassment', 'Harassment or bullying'],
  ['spam', 'Spam or scam'],
  ['hate', 'Hate'],
  ['sexual', 'Sexual content'],
  ['self_harm', 'Self-harm'],
  ['other', 'Something else'],
]

/** Press and hold a message: react, reply, copy, delete, pin, report, block. */
export default function ChatMessageSheet({
  message,
  page,
  onClose,
  onReply,
  onReact,
  onChanged,
}: {
  message: ChatMessage | null
  page: ChatPage
  onClose: () => void
  onReply: (m: ChatMessage) => void
  onReact: (m: ChatMessage, emoji: string) => void
  onChanged: () => void
}) {
  const [mode, setMode] = useState<'menu' | 'report' | 'block'>('menu')
  const [alsoReport, setAlsoReport] = useState(false)
  const [busy, setBusy] = useState(false)
  const close = () => {
    setMode('menu')
    setAlsoReport(false)
    onClose()
  }
  if (!message) return null
  const m = message
  const first = m.user.name.split(' ')[0]
  const row = 'flex min-h-[52px] w-full items-center gap-3.5 text-left text-[16px] font-bold'

  const run = async (fn: () => Promise<unknown>, done: string) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      toast.success(done)
      onChanged()
      close()
    } catch (e: any) {
      const detail = e?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ChatSheet open={!!message} onClose={close} label="Message options">
      {mode === 'menu' && (
        <>
          {!page.closed && (
            <div className="mb-2 flex justify-between" role="group" aria-label="React">
              {REACTIONS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => onReact(m, emoji)} aria-label={`React ${emoji}`} className="flex size-12 items-center justify-center rounded-full text-[26px] active:scale-90">
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <p className="mb-1 text-[12.5px] font-bold text-[var(--muted)]">{m.is_mine ? 'You' : m.user.name} · Day {m.day_number}</p>
          {!page.closed && page.can_post && (
            <button type="button" onClick={() => onReply(m)} className={row}>
              <Reply className="size-5" aria-hidden="true" />
              {m.kind === 'question' && page.is_creator ? 'Answer this question' : 'Reply'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(m.body).then(() => toast.success('Copied'))
              close()
            }}
            className={row}
          >
            <Copy className="size-5" aria-hidden="true" />
            Copy text
          </button>
          {page.is_creator && page.room === 'watchers' && (
            <button type="button" onClick={() => void run(() => chatService.pin(m.id, !m.pinned), m.pinned ? 'Unpinned' : 'Pinned')} className={row}>
              <Pin className="size-5" aria-hidden="true" />
              {m.pinned ? 'Unpin' : 'Pin to the top'}
            </button>
          )}
          {(m.is_mine || page.is_creator) && (
            <button type="button" onClick={() => void run(() => chatService.remove(m.id), m.is_mine ? 'Message deleted' : 'Message removed')} className={`${row} text-[#B42318]`}>
              <Trash2 className="size-5" aria-hidden="true" />
              {m.is_mine ? 'Delete for everyone' : 'Remove message'}
            </button>
          )}
          {!m.is_mine && (
            <>
              <span className="my-1 block h-px bg-[var(--line)]" />
              <button type="button" onClick={() => setMode('report')} className={`${row} text-[#B42318]`}>
                <Flag className="size-5" aria-hidden="true" />
                Report message
              </button>
              {!m.is_creator && (
                <button type="button" onClick={() => setMode('block')} className={`${row} text-[#B42318]`}>
                  <Ban className="size-5" aria-hidden="true" />
                  Block {first}
                </button>
              )}
            </>
          )}
        </>
      )}

      {mode === 'report' && (
        <div>
          <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">Why are you reporting this?</h2>
          <p className="mt-1 text-[13.5px] text-[var(--muted)]">{first} won’t know it was you. Three reports hide a message until we review it.</p>
          <div className="mt-3 flex flex-col">
            {REASONS.map(([value, label]) => (
              <button key={value} type="button" disabled={busy} onClick={() => void run(() => chatService.report(m.id, value), 'Reported. Thank you.')} className={row}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'block' && (
        <div>
          <h2 className="text-[21px] font-extrabold tracking-[-0.02em]">Block {first}?</h2>
          <p className="mt-1 text-[13px] font-semibold text-[var(--muted)]">They won’t be told.</p>
          <ul className="mt-3 flex flex-col gap-2 text-[14.5px] leading-snug">
            <li>You won’t see each other’s messages, moments, comments or replies.</li>
            <li>They can’t follow you, dare you, invite you or join your pacts.</li>
            <li>In a pact or circle you’re both in, you both stay; their messages are hidden for you.</li>
            <li>Unblock any time in Edit profile → Blocked people.</li>
          </ul>
          <label className="mt-3 flex min-h-11 items-center gap-2.5 text-[14.5px] font-bold">
            <input type="checkbox" checked={alsoReport} onChange={(e) => setAlsoReport(e.target.checked)} className="size-5 accent-[#B42318]" />
            Also report this message
          </label>
          <button
            type="button"
            disabled={busy || m.user.id == null}
            onClick={() =>
              void run(async () => {
                if (alsoReport) await chatService.report(m.id, 'harassment')
                await blockService.block(Number(m.user.id))
              }, `${first} is blocked`)
            }
            className="mt-3 h-[52px] w-full rounded-full bg-[#B42318] text-[16px] font-extrabold text-white disabled:opacity-60"
          >
            Block {first}
          </button>
          <button type="button" onClick={() => setMode('menu')} className="mt-1 h-12 w-full text-[15px] font-extrabold">
            Cancel
          </button>
        </div>
      )}
    </ChatSheet>
  )
}
