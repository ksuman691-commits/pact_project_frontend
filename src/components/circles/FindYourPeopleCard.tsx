'use client'

import { ChevronRight, Sparkles } from 'lucide-react'
import { useDiscoverCircles } from '@/hooks/useDiscoverCircles'
import { circleInitials } from '@/lib/circleInitials'

/**
 * The way into open circles from the Circles tab: solid red like the tab, with a faint shine and
 * a peek at real circles to join ("Exam season, Getting fitter and 9 more").
 */
export default function FindYourPeopleCard({ onOpen }: { onOpen: () => void }) {
  const discover = useDiscoverCircles('')
  const circles = discover.data || []
  const peek = circles.slice(0, 3)
  const more = circles.length - 2
  const line =
    circles.length === 0
      ? 'Open circles anyone can join'
      : circles.length === 1
        ? `Join ${circles[0].name}`
        : circles.length === 2
          ? `${circles[0].name} and ${circles[1].name}`
          : `${circles[0].name}, ${circles[1].name} and ${more} more`
  const known = circles.find((circle) => circle.people_you_know_count > 0)

  return (
    <button
      type="button"
      onClick={onOpen}
      className="cp-shine cp-shine-soft relative flex w-full items-center gap-3 overflow-hidden border-b border-[var(--edge)] px-3 py-2.5 text-left text-[var(--ink)] transition active:scale-[0.99]"
      style={{
        background: 'var(--circles)',
      }}
    >
      <span className="relative z-[1] flex shrink-0 items-center" aria-hidden="true">
        {peek.length > 0 ? (
          peek.map((circle, index) => (
            <span
              key={circle.id}
              className={`flex size-[38px] items-center justify-center overflow-hidden rounded-full border-2 border-[var(--circles)] bg-white font-extrabold text-[var(--ink)] ${circle.icon_emoji && !circle.photo_url ? 'text-[16px]' : 'text-[12.5px]'}`}
              style={{ marginLeft: index === 0 ? 0 : -12, zIndex: 3 - index }}
            >
              {circle.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={circle.photo_url} alt="" className="size-full object-cover" />
              ) : (
                circle.icon_emoji || circleInitials(circle.name)
              )}
            </span>
          ))
        ) : (
          <span className="flex size-[42px] items-center justify-center rounded-full bg-white">
            <Sparkles className="size-5" strokeWidth={2.4} />
          </span>
        )}
      </span>
      <span className="relative z-[1] min-w-0 flex-1">
        <span className="block text-[16px] font-extrabold leading-tight tracking-[-0.015em]">Find your people!</span>
        <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-[var(--muted)]">
          {known ? `${known.people_you_know[0]?.name?.split(/\s+/)[0] || 'Someone you follow'} is in ${known.name}!` : line}
        </span>
      </span>
      <span className="relative z-[1] flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[var(--ink)]" aria-hidden="true">
        <ChevronRight className="size-5" strokeWidth={2.6} />
      </span>
    </button>
  )
}
