'use client'

import { useState } from 'react'
import { Flag, MessageCircle, MoreHorizontal, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import type { MomentReportReason } from '@/services/api'
import Avatar from '@/components/Avatar'
import ConfirmModal from '@/components/ConfirmModal'
import MomentGif from '@/components/MomentGif'
import ProfileLink from '@/components/ProfileLink'
import ReportSheet from '@/components/ui/ReportSheet'
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { SettingsButton } from '@/components/profile/SettingsGroup'
import { pactTextService, useRefreshTexts, writerFirstName, type PactText } from '@/lib/api/pactTexts'
import { slot } from '@/lib/pactWhen'
import { postedAgo } from '@/lib/stories'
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
  if (weight <= 80) return big ? 'text-[25px] leading-[1.25]' : 'text-[21px] leading-[1.3]'
  if (weight <= 170) return big ? 'text-[20px] leading-[1.35]' : 'text-[18px] leading-[1.35]'
  return 'text-[16px] leading-[1.42]'
}

/** Delete your own text, or report someone else's. */
export function TextPostMenu({ post, weekly = false, onDark = false, className = '' }: { post: PactText; weekly?: boolean; onDark?: boolean; className?: string }) {
  const { user } = useAuthStore()
  const refresh = useRefreshTexts()
  const mine = user?.id != null && Number(user.id) === post.user_id
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState<'delete' | 'report' | null>(null)
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    setBusy(true)
    try {
      await pactTextService.remove(post.pact_id, post.id)
      setAsking(null)
      refresh(post.pact_id)
      toast.success('Post deleted')
    } catch {
      toast.error("Couldn't delete that. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    // The card and the photo area behind it open the pact on a tap; the menu and its sheets must not.
    <span className={className} onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={mine ? 'More about your post' : `More about ${writerFirstName(post)}'s post`}
        aria-haspopup="dialog"
        className={`flex size-11 items-center justify-center rounded-full ${onDark ? 'text-white' : 'text-[var(--muted)]'}`}
      >
        <MoreHorizontal className="size-[22px]" aria-hidden="true" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={mine ? 'Your post' : 'This post'}>
        <SheetTitle sub={post.day_number != null ? slot(post.day_number, weekly) : undefined}>{mine ? 'Your post' : `${writerFirstName(post)}'s post`}</SheetTitle>
        <SheetGroup>
          {mine ? (
            <SettingsButton icon={<Trash2 />} title="Delete this post" danger onClick={() => { setOpen(false); setAsking('delete') }} />
          ) : (
            <SettingsButton icon={<Flag />} title="Report this post" danger onClick={() => { setOpen(false); setAsking('report') }} />
          )}
        </SheetGroup>
      </Sheet>
      <ConfirmModal
        isOpen={asking === 'delete'}
        onClose={() => setAsking(null)}
        onConfirm={() => void remove()}
        loading={busy}
        title="Delete this post?"
        description="It goes for everyone. Comments under it stay on the pact."
        confirmLabel="Delete post"
        cancelLabel="Keep it"
        destructive
      />
      {asking === 'report' && (
        <ReportSheet
          onClose={() => setAsking(null)}
          title="Report this post"
          sub="Our team checks every report. They won't know it was you."
          reasons={REASONS}
          note={300}
          action="Send report"
          onSend={async (reason, note) => {
            try {
              await pactTextService.report(post.pact_id, post.id, reason, note)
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
    </span>
  )
}

/** The words themselves, with the GIF under them. */
export function TextPostWords({ post, big = false, clamp = '' }: { post: PactText; big?: boolean; clamp?: string }) {
  return (
    <>
      <p className={`whitespace-pre-wrap break-words font-semibold tracking-[-0.005em] ${textSize(post.text, big)} ${clamp}`}>{post.text}</p>
      {post.gif && <MomentGif name={post.gif} size={big ? 84 : 64} className="mt-3" />}
      {post.taken_down && <p className="mt-2 text-[12.5px] font-bold">Taken down by our team. Only you see it.</p>}
    </>
  )
}

/** A text as a slide, where a photo would be. Pale on a feed card, navy on the pact page (like its other days without a photo). */
export function TextPostSlide({ post, weekly = false, page = false }: { post: PactText; weekly?: boolean; page?: boolean }) {
  return (
    <div className={`absolute inset-0 flex flex-col ${page ? 'bg-[var(--navy)] text-white' : 'bg-[#E9EEF8] text-[var(--ink)]'}`}>
      {!page && <TextPostMenu post={post} weekly={weekly} className="absolute right-1 top-1 z-10" />}
      {/* Safe centring: a post too tall for the slide starts at its first line. On a card it fades out above
          the day label and a tap opens the whole of it; on the pact page it scrolls. */}
      <div
        className={`flex min-h-0 flex-1 flex-col ${page ? 'mb-11 mt-[68px] overflow-y-auto px-7' : 'mb-[52px] mt-10 overflow-hidden px-6 pb-4 [mask-image:linear-gradient(to_bottom,#000_calc(100%-22px),transparent)]'} [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
        <div className="my-auto">
          <TextPostWords post={post} big />
        </div>
      </div>
      {page && <TextPostMenu post={post} weekly={weekly} onDark className="absolute bottom-1 right-2 z-20" />}
    </div>
  )
}

/** A text in a list (a pact with no photo yet, or one that has ended), and on a feed card without a photo. */
export default function TextPostCard({ post, weekly = false, showWriter = true, onComment }: { post: PactText; weekly?: boolean; showWriter?: boolean; onComment?: () => void }) {
  const { user } = useAuthStore()
  const mine = user?.id != null && Number(user.id) === post.user_id
  const when = [post.day_number != null ? slot(post.day_number, weekly) : null, postedAgo(post.created_at)].filter(Boolean).join(' · ')
  const said = post.latest_comment
  return (
    <div className="rounded-[18px] bg-[#E9EEF8] pb-3.5 pl-4 pr-1 pt-1 text-[var(--ink)]">
      <div className="flex min-h-11 items-center gap-2">
        {showWriter ? (
          <ProfileLink username={post.username} className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">
            <Avatar name={post.full_name || post.username} avatarUrl={post.avatar_url} onFire={post.on_fire} size={26} />
            <span className="min-w-0 truncate">
              <span className="font-extrabold">{mine ? 'You' : post.full_name || post.username}</span>
              <span className="font-medium text-[var(--muted)]"> · {when}</span>
            </span>
          </ProfileLink>
        ) : (
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-[var(--muted)]">{when}</span>
        )}
        <TextPostMenu post={post} weekly={weekly} className="shrink-0" />
      </div>
      <div className="pr-3">
        <TextPostWords post={post} clamp={onComment ? '' : 'line-clamp-[9]'} />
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
      </div>
    </div>
  )
}
