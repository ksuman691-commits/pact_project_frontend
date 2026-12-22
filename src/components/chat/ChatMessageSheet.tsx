'use client'

import { useState } from 'react'
import { Ban, Copy, Flag, Pin, Reply, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { blockService, chatService, type ChatMessage, type ChatPage } from '@/services/api'
import ReportSheet from '@/components/ui/ReportSheet'
import Sheet, { SheetButton, SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { SettingsButton, SettingsSwitch } from '@/components/profile/SettingsGroup'

const REACTIONS = ['❤️', '🔥', '👏', '💪', '😂']
const REASONS = [
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'spam', label: 'Spam or scam' },
  { id: 'hate', label: 'Hate' },
  { id: 'sexual', label: 'Sexual content' },
  { id: 'self_harm', label: 'Self-harm' },
  { id: 'other', label: 'Something else' },
] as const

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

  if (mode === 'report') {
    return (
      <ReportSheet
        onClose={close}
        title="Report this message"
        sub={`${first} won't know it was you. Three reports hide a message until we check it.`}
        reasons={REASONS}
        action="Send report"
        onSend={async (reason) => {
          try {
            await chatService.report(m.id, reason)
            toast.success('Reported. Thank you.')
            onChanged()
            return true
          } catch (e: any) {
            const detail = e?.response?.data?.detail
            toast.error(typeof detail === 'string' ? detail : "Couldn't send that report. Try again.")
            return false
          }
        }}
      />
    )
  }

  return (
    <Sheet open={!!message} onClose={close} label="Message options" locked={busy}>
      {mode === 'menu' && (
        <>
          <p className="line-clamp-2 px-1 text-[14px] leading-snug text-[var(--muted)]">
            <span className="font-bold text-[var(--ink)]">{m.is_mine ? 'You' : first}</span> · {m.body}
          </p>
          {!page.closed && (
            <div className="flex justify-between rounded-full border border-[var(--hairline)] bg-white px-2 py-0.5" role="group" aria-label="React">
              {REACTIONS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => onReact(m, emoji)} aria-label={`React ${emoji}`} className="flex size-12 items-center justify-center rounded-full text-[25px] active:scale-90">
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <SheetGroup>
            {!page.closed && page.can_post && <SettingsButton icon={<Reply />} title={m.kind === 'question' && page.is_creator ? 'Answer this question' : 'Reply'} onClick={() => onReply(m)} />}
            <SettingsButton
              icon={<Copy />}
              title="Copy text"
              onClick={() => {
                void navigator.clipboard?.writeText(m.body).then(() => toast.success('Copied'))
                close()
              }}
            />
            {page.is_creator && page.room === 'watchers' && <SettingsButton icon={<Pin />} title={m.pinned ? 'Unpin' : 'Pin to the top'} onClick={() => void run(() => chatService.pin(m.id, !m.pinned), m.pinned ? 'Unpinned' : 'Pinned')} />}
          </SheetGroup>
          <SheetGroup>
            {(m.is_mine || page.is_creator) && <SettingsButton icon={<Trash2 />} title={m.is_mine ? 'Delete for everyone' : 'Remove message'} danger onClick={() => void run(() => chatService.remove(m.id), m.is_mine ? 'Message deleted' : 'Message removed')} />}
            {!m.is_mine && <SettingsButton icon={<Flag />} title="Report message" danger onClick={() => setMode('report')} />}
            {!m.is_mine && !m.is_creator && <SettingsButton icon={<Ban />} title={`Block ${first}`} danger onClick={() => setMode('block')} />}
          </SheetGroup>
        </>
      )}

      {mode === 'block' && (
        <>
          <SheetTitle sub="They won't be told. You can unblock them in Edit profile.">Block {first}?</SheetTitle>
          <ul className="flex list-disc flex-col gap-1.5 pl-6 pr-1 text-[14.5px] leading-snug">
            <li>You won&apos;t see each other&apos;s messages, moments, comments or replies.</li>
            <li>They can&apos;t follow you, dare you, invite you or join your pacts.</li>
            <li>In a pact or circle you&apos;re both in, you both stay.</li>
          </ul>
          <SheetGroup>
            <SettingsSwitch icon={<Flag />} title="Also report this message" on={alsoReport} onToggle={() => setAlsoReport((v) => !v)} />
          </SheetGroup>
          <div className="flex flex-col gap-2">
            <SheetButton
              tone="danger"
              disabled={busy || m.user.id == null}
              onClick={() =>
                void run(async () => {
                  if (alsoReport) await chatService.report(m.id, 'harassment')
                  await blockService.block(Number(m.user.id))
                }, `${first} is blocked`)
              }
            >
              Block {first}
            </SheetButton>
            <SheetButton tone="quiet" onClick={() => setMode('menu')}>Cancel</SheetButton>
          </div>
        </>
      )}
    </Sheet>
  )
}
