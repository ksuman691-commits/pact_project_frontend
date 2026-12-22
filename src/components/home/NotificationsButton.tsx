import { Bell } from 'lucide-react'

/** The bell with its unread count, in Home's top bar and in the bar it folds into. */
export default function NotificationsButton({ count = 0, onClick }: { count?: number; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition active:scale-95"
      aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
    >
      <Bell className="size-[22px]" strokeWidth={2} aria-hidden="true" />
      {count > 0 && (
        <span
          className="absolute right-0 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--paper)] bg-[var(--navy)] px-1 text-[10px] font-bold text-white"
          aria-hidden="true"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  )
}
