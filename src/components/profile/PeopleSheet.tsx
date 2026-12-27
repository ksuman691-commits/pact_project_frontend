'use client'

import { useRouter } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import Avatar from '@/components/Avatar'
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { closeThenNavigate } from '@/hooks/useBackToClose'

interface Person {
  id: number | string
  username: string
  full_name?: string | null
  avatar_url?: string | null
  on_fire?: boolean | null
}

/** Followers / following. */
export default function PeopleSheet({ open, title, people, emptyText, onClose }: { open: boolean; title: string; people: Person[]; emptyText: string; onClose: () => void }) {
  const router = useRouter()
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <SheetTitle sub={people.length === 0 ? emptyText : undefined}>{title}</SheetTitle>
      {people.length > 0 && (
        <SheetGroup>
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              // Closing and pushing in the same tick let the sheet's Back cancel the push,
              // so tapping a person did nothing.
              onClick={() => closeThenNavigate(onClose, () => router.push(`/profile/${encodeURIComponent(person.username)}`))}
              className="flex min-h-[62px] w-full items-center gap-3 px-3.5 py-2 text-left active:bg-[var(--card-muted)]"
            >
              <Avatar name={person.full_name || person.username} avatarUrl={person.avatar_url} onFire={person.on_fire} size={42} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold leading-snug">{person.full_name || person.username}</span>
                <span className="block truncate text-[12.5px] text-[var(--muted)]">@{person.username}</span>
              </span>
              <ChevronRight className="size-[18px] shrink-0 text-[var(--muted)]" aria-hidden="true" />
            </button>
          ))}
        </SheetGroup>
      )}
    </Sheet>
  )
}
