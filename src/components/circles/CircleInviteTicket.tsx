import ProfileLink from '@/components/ProfileLink'
import Avatar from '@/components/Avatar'
import Ticket from '@/components/ui/Ticket'

/** "Akshay invited you to Morning runners": both faces, their note, and the two answers. */
export default function CircleInviteTicket({
  inviterName,
  inviterUsername,
  inviterAvatarUrl,
  inviterOnFire,
  circleName,
  circlePhotoUrl,
  message,
  note,
  busy,
  onAccept,
  onDecline,
  className = '',
}: {
  inviterName: string
  inviterUsername?: string | null
  inviterAvatarUrl?: string | null
  inviterOnFire?: boolean | null
  /** Left out on the circle's own page, where the name is already on top. */
  circleName?: string | null
  circlePhotoUrl?: string | null
  message?: string | null
  note?: string | null
  busy?: 'accept' | 'decline' | null
  onAccept: () => void
  onDecline: () => void
  className?: string
}) {
  const to = circleName || 'this circle'
  return (
    <Ticket
      tone="circle"
      label={`Invite to ${to}`}
      className={className}
      top={
        <div className="flex items-center gap-3 px-4 py-4">
          <span className="flex shrink-0 items-center">
            <ProfileLink username={inviterUsername} name={inviterName} className="relative z-[1] rounded-full border-2 border-white">
              <Avatar name={inviterName} avatarUrl={inviterAvatarUrl} onFire={inviterOnFire} flameCorner={circleName ? 'top' : 'bottom'} size={44} />
            </ProfileLink>
            {circleName && (
              <span className="-ml-3 overflow-hidden rounded-full border-2 border-white">
                <Avatar name={circleName} avatarUrl={circlePhotoUrl} size={44} />
              </span>
            )}
          </span>
          <p className="min-w-0 flex-1 text-[14.5px] font-semibold leading-[1.3]">
            <ProfileLink username={inviterUsername} className="font-extrabold">{inviterName}</ProfileLink> invited you to {circleName ? <b className="font-extrabold">{circleName}</b> : 'this circle'}
          </p>
        </div>
      }
    >
      <div className="px-4 pb-4 pt-4">
        {message && <p className="text-[14.5px] font-semibold leading-[1.4]">&ldquo;{message}&rdquo;</p>}
        {note && <p className={`text-[12.5px] leading-[1.4] text-[var(--muted)] ${message ? 'mt-1' : ''}`}>{note}</p>}
        <div className={`grid grid-cols-2 gap-2 ${message || note ? 'mt-3.5' : ''}`}>
          <button type="button" onClick={onDecline} disabled={!!busy} aria-label={`Decline invite to ${to}`} className="flex h-12 items-center justify-center rounded-full border border-[var(--edge-btn)] text-[13.5px] font-bold transition active:scale-[0.98] disabled:opacity-60">
            {busy === 'decline' ? 'Declining…' : 'Decline'}
          </button>
          <button type="button" onClick={onAccept} disabled={!!busy} aria-label={`Accept invite to ${to}`} className="flex h-12 items-center justify-center rounded-full bg-[var(--navy)] text-[13.5px] font-extrabold text-white transition active:scale-[0.98] disabled:opacity-60">
            {busy === 'accept' ? 'Joining…' : 'Accept'}
          </button>
        </div>
      </div>
    </Ticket>
  )
}
