'use client'

import { useState } from 'react'
import { Flag, MessageCircle, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import type { MomentReportReason } from '@/services/api'
import Avatar from '@/components/Avatar'
import CircleMark from '@/components/brand/CircleMark'
import ConfirmModal from '@/components/ConfirmModal'
import MomentGif from '@/components/MomentGif'
import ProfileLink from '@/components/ProfileLink'
import TextPostSheet from '@/components/stories/TextPostSheet'
import ReportSheet from '@/components/ui/ReportSheet'
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import { pactTextService, useRefreshTexts, writerFirstName, type PactText } from '@/lib/api/pactTexts'
import { slot } from '@/lib/pactWhen'
import { postedAt } from '@/lib/stories'
import { useAuthStore } from '@/store/auth'

const REASONS: { id: MomentReportReason; label: string; hint: string }[] = [
  { id: 'offensive', label: 'Offensive', hint: 'Hate, bullying or sexual words' },
  { id: 'harmful', label: 'Dangerous', hint: 'Could hurt someone' },
  { id: 'scam', label: 'Scam or fraud', hint: 'Asks for money, or a fake offer' },
  { id: 'spam', label: 'Spam', hint: 'Ads, or the same thing again' },
]

/** Short posts read big, long ones still fit. Line breaks count as length. */
function textSize(text: string, big: boolean) {
  const weight = text.length + (text.split('\n').length - 1) * 28
  if (weight <= 80) return big ? 'text-[23px] leading-[1.3]' : 'text-[19px] leading-[1.35]'
  if (weight <= 200) return big ? 'text-[19px] leading-[1.38]' : 'text-[17px] leading-[1.4]'
  return big ? 'text-[16.5px] leading-[1.42]' : 'text-[15.5px] leading-[1.42]'
}

/**
 * What can be done with a text: edit or delete your own, report someone else's.
 * `rows` go in any menu (null when there's no post); `sheets` is what they open, and stays mounted outside that menu.
 */
export function useTextPostActions(post: PactText | null, weekly = false) {
  const { user } = useAuthStore()
  const refresh = useRefreshTexts()
  const [asking, setAsking] = useState<{ what: 'edit' | 'delete' | 'report'; post: PactText } | null>(null)
  const [busy, setBusy] = useState(false)
  const mine = post != null && user?.id != null && Number(user.id) === post.user_id
  const ask = (what: 'edit' | 'delete' | 'report', close: () => void) => {
    close()
    if (post) setAsking({ what, post })
  }

  const remove = async (gone: PactText) => {
    setBusy(true)
    try {
      await pactTextService.remove(gone.pact_id, gone.id)
      setAsking(null)
      refresh(gone.pact_id)
      toast.success('Post deleted')
    } catch {
      toast.error("Couldn't delete that. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const rows = !post ? null : (close: () => void) => mine ? (
    <>
      {!post.taken_down && <SettingsButton icon={<Pencil />} title="Edit this post" arrow onClick={() => ask('edit', close)} />}
      <SettingsButton icon={<Trash2 />} title="Delete this post" danger onClick={() => ask('delete', close)} />
    </>
  ) : (
    <SettingsButton icon={<Flag />} title="Report this post" danger onClick={() => ask('report', close)} />
  )

  const target = asking?.post
  const sheets = (
    <>
      <ConfirmModal
        isOpen={asking?.what === 'delete'}
        onClose={() => setAsking(null)}
        onConfirm={() => target && void remove(target)}
        loading={busy}
        title="Delete this post?"
        description="It goes for everyone. Comments under it stay on the pact."
        confirmLabel="Delete post"
        cancelLabel="Keep it"
        destructive
      />
      {asking?.what === 'edit' && target && (
        <TextPostSheet
          pactId={target.pact_id}
          when={target.day_number != null ? slot(target.day_number, weekly) : null}
          onClose={() => setAsking(null)}
          edit={{ title: 'Edit post', text: target.text, gif: target.gif, save: ({ text, gif }) => pactTextService.edit(target.pact_id, target.id, text, gif) }}
        />
      )}
      {asking?.what === 'report' && target && (
        <ReportSheet
          onClose={() => setAsking(null)}
          title="Report this post"
          sub="Our team checks every report. They won't know it was you."
          reasons={REASONS}
          note={300}
          action="Send report"
          onSend={async (reason, note) => {
            try {
              await pactTextService.report(target.pact_id, target.id, reason, note)
              toast.success('Thanks. Our team will take a look.')
              return true
            } catch (error: any) {
              const detail = error?.response?.data?.detail
              toast.error(typeof detail === 'string' ? detail : "Couldn't send that report. Try again.")
              return false
            }
          }}
        />
      )}
    </>
  )
  return { rows, sheets, mine }
}

/** The three dots on the post itself, where no other menu holds its actions (the pact page, lists). */
function TextPostMenu({ post, weekly = false, className = '' }: { post: PactText; weekly?: boolean; className?: string }) {
  const [open, setOpen] = useState(false)
  const { rows, sheets, mine } = useTextPostActions(post, weekly)
  return (
    // The photo area behind it takes taps and holds; the menu and its sheets must not reach it.
    <span className={className} onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={mine ? 'More about your post' : `More about ${writerFirstName(post)}'s post`}
        aria-haspopup="dialog"
        className="flex size-11 items-center justify-center rounded-full text-[var(--muted)]"
      >
        <MoreHorizontal className="size-[22px]" aria-hidden="true" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={mine ? 'Your post' : 'This post'}>
        <SheetTitle sub={post.day_number != null ? slot(post.day_number, weekly) : undefined}>{mine ? 'Your post' : `${writerFirstName(post)}'s post`}</SheetTitle>
        <SheetGroup>{rows?.(() => setOpen(false))}</SheetGroup>
      </Sheet>
      {sheets}
    </span>
  )
}

/** The post itself, as on the writing screen: a face, a name and when, then the words, then the GIF. */
function Words({ post, weekly, big = false, clamp = '', children }: { post: PactText; weekly: boolean; big?: boolean; clamp?: string; children?: React.ReactNode }) {
  const { user } = useAuthStore()
  const mine = user?.id != null && Number(user.id) === post.user_id
  const when = [post.day_number != null ? slot(post.day_number, weekly) : null, postedAt(post.created_at), post.edited ? 'Edited' : null].filter(Boolean).join(' · ')
  const face = big ? 40 : 36
  return (
    <div className="flex gap-3">
      <ProfileLink username={post.username} className="shrink-0 self-start">
        <Avatar name={post.full_name || post.username} avatarUrl={post.avatar_url} onFire={post.on_fire} size={face} />
      </ProfileLink>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-1.5 text-[13.5px] leading-[1.35]">
          <ProfileLink username={post.username} className="min-w-0 truncate font-extrabold">{mine ? 'You' : post.full_name || post.username}</ProfileLink>
          <span className="shrink-0 font-medium text-[var(--muted)]">{when}</span>
        </p>
        <p className={`mt-1 whitespace-pre-wrap break-words tracking-[-0.005em] ${textSize(post.text, big)} ${clamp}`}>{post.text}</p>
        {post.gif && <MomentGif name={post.gif} size={big ? 84 : 64} className="mt-3" />}
        {post.taken_down && <p className="mt-2 text-[12.5px] font-bold">Taken down by our team. Only you see it.</p>}
        {children}
      </div>
    </div>
  )
}

/**
 * A text as a slide, where a photo would be: a white page with the CirclePact mark in the corner, like
 * a tweet (owner, 29 Dec). Its own three dots show only where no menu above it holds its actions.
 */
export function TextPostSlide({ post, weekly = false, page = false, menu = false }: { post: PactText; weekly?: boolean; /** On the pact page, under its buttons. */ page?: boolean; menu?: boolean }) {
  return (
    // The hairlines set the white slide off from the white card around it.
    <div className={`absolute inset-0 flex flex-col bg-white text-[var(--ink)] ${page ? '' : 'border-y border-[var(--hairline)]'}`}>
      <div className={`flex h-11 shrink-0 items-center justify-between ${page ? 'mt-[64px] pl-5 pr-1.5' : 'mt-2 px-4'}`}>
        <CircleMark size={28} title="CirclePact" />
        {menu && <TextPostMenu post={post} weekly={weekly} />}
      </div>
      {/* Safe centring: a post too tall for the slide starts at its first line. On a card it fades out at
          the bottom and a tap opens the whole of it; on the pact page it scrolls. */}
      <div
        className={`flex min-h-0 flex-1 flex-col ${page ? 'overflow-y-auto px-5 pb-4 pt-1' : 'overflow-hidden px-4 pb-5 pt-1 [mask-image:linear-gradient(to_bottom,#000_calc(100%-24px),transparent)]'} [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
        {/* A little above the middle, where a short post looks centred under the mark. */}
        <div className="mb-auto mt-auto pb-[8%]">
          <Words post={post} weekly={weekly} big />
        </div>
      </div>
    </div>
  )
}

/** A text in a list (a pact with no photo yet, or one that has ended), and on a feed card without a photo. */
export default function TextPostCard({ post, weekly = false, menu = true, onComment }: { post: PactText; weekly?: boolean; /** Off where the card around it has the menu. */ menu?: boolean; onComment?: () => void }) {
  const { user } = useAuthStore()
  const said = post.latest_comment
  return (
    <div className={`rounded-[18px] border border-[var(--hairline)] bg-white pb-3.5 pl-3.5 text-[var(--ink)] ${menu ? 'pr-1 pt-1' : 'pr-3.5 pt-3'}`}>
      <div className={`flex items-center justify-between ${menu ? 'h-11' : 'mb-2.5'}`}>
        <CircleMark size={24} title="CirclePact" />
        {menu && <TextPostMenu post={post} weekly={weekly} className="shrink-0" />}
      </div>
      <div className={menu ? 'pr-2.5' : ''}>
        <Words post={post} weekly={weekly} clamp={onComment ? '' : 'line-clamp-[9]'}>
          {said && (
            <p className="mt-2.5 line-clamp-2 break-words text-[13px] leading-[1.4]">
              <span className="font-extrabold">{Number(user?.id) === said.user_id ? 'You' : String(said.full_name || said.username).trim().split(/\s+/)[0]}</span> {said.text}
            </p>
          )}
          {onComment && (
            <button type="button" onClick={onComment} className="-mb-2.5 mt-0.5 flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-[var(--navy)]">
              <MessageCircle className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
              {post.comment_count > 0 ? `${post.comment_count} ${post.comment_count === 1 ? 'comment' : 'comments'}` : 'Comment'}
            </button>
          )}
        </Words>
      </div>
    </div>
  )
}
