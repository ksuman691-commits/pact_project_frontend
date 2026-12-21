'use client'

import { ChevronRight, Sparkles } from 'lucide-react'
import { useDiscoverCircles } from '@/hooks/useDiscoverCircles'
import { circleInitials } from '@/lib/circleInitials'

/** The line round the curves. White; gold would be '#FFC72C'. */
const EDGE = 'rgba(255,255,255,0.95)'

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
      className="cp-shine cp-shine-soft relative mt-1 flex w-full items-center gap-3.5 overflow-hidden rounded-[22px] border px-4 py-4 text-left text-white transition active:scale-[0.99]"
      // Solid red with a thin white line set just inside the curve (a 3px red lip, then 1.5px white),
      // the way Pinterest and Zomato pair their red with white only. Gold (#FFC72C) was the other
      // option; white keeps yellow for Dares.
      style={{
        background: 'var(--circles)',
        borderColor: 'var(--circles-deep)',
        boxShadow: `inset 0 0 0 3px var(--circles), inset 0 0 0 4.5px ${EDGE}, 0 10px 24px rgba(229,54,59,0.28)`,
      }}
    >
      <span className="relative z-[1] flex shrink-0 items-center" aria-hidden="true">
        {peek.length > 0 ? (
          peek.map((circle, index) => (
            <span
              key={circle.id}
              className={`flex size-[38px] items-center justify-center overflow-hidden rounded-full border-2 border-[#E5363B] bg-white font-extrabold text-[#C42B30] ${circle.icon_emoji && !circle.photo_url ? 'text-[19px]' : 'text-[13px]'}`}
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
          <span className="flex size-[42px] items-center justify-center rounded-full bg-white/20">
            <Sparkles className="size-5" strokeWidth={2.4} />
          </span>
        )}
      </span>
      <span className="relative z-[1] min-w-0 flex-1">
        <span className="block text-[18px] font-extrabold leading-tight tracking-[-0.03em] text-white">Find your people!</span>
        <span className="mt-0.5 block truncate text-[13.5px] font-semibold text-white">
          {known ? `${known.people_you_know[0]?.name?.split(/\s+/)[0] || 'Someone you follow'} is in ${known.name}!` : line}
        </span>
      </span>
      <span className="relative z-[1] flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#E5363B]" aria-hidden="true">
        <ChevronRight className="size-5" strokeWidth={2.6} />
      </span>
    </button>
  )
}
