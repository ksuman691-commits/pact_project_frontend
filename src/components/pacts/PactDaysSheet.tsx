'use client'

import { X } from 'lucide-react'
import BodyPortal from '@/components/BodyPortal'
import { useBackToClose } from '@/hooks/useBackToClose'
import { chapterLine, type Chapter, type StoryDay } from '@/lib/pactStory'

type Tile = { day: number; thumbnail_url?: string | null; video_url?: string | null; type?: string | null }

/**
 * All days of a pact, a week per row (7 columns): thumbnails, rest days yellow, missed hollow,
 * still to come dashed, comebacks marked. Tap a day to open it.
 */
export default function PactDaysSheet({
  open,
  onClose,
  title,
  story,
  tiles,
  chapters,
  selected,
  onPick,
}: {
  open: boolean
  onClose: () => void
  title: string
  story: StoryDay[]
  tiles: Tile[]
  chapters: Chapter[]
  selected: number
  onPick: (day: number) => void
}) {
  useBackToClose(open, onClose)
  if (!open) return null
  const weeks: StoryDay[][] = []
  for (let i = 0; i < story.length; i += 7) weeks.push(story.slice(i, i + 7))
  const posted = story.filter((d) => d.state === 'moment').length
  const comebacks = story.filter((d) => d.comebackAfter != null).length

  return (
    <BodyPortal>
      <div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-modal="true" aria-label="All days">
        <button type="button" aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
        <div className="relative mx-auto flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[24px] bg-[var(--paper)] pb-[max(1rem,env(safe-area-inset-bottom))] text-[var(--ink)]">
          <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
            <div className="min-w-0">
              <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">All days</h2>
              <p className="truncate text-[13px] text-[var(--muted)]">
                {title} · {posted} of {story.length} days posted{comebacks ? ` · ${comebacks} ${comebacks === 1 ? 'comeback' : 'comebacks'}` : ''}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full">
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 pb-2">
            {weeks.map((week, w) => {
              const chapter = story.length <= 56 ? chapters[w] : chapters.find((c) => c.from >= week[0].day && c.from <= week[week.length - 1].day)
              return (
                <div key={w} className="mb-3">
                  {chapter && <p className="mb-1.5 text-[12.5px] font-bold text-[var(--muted)]">{chapterLine(chapter)}</p>}
                  <div className="grid grid-cols-7 gap-1.5">
                    {week.map((d) => {
                      const tile = tiles[d.day - 1]
                      const thumb = d.state === 'moment' && tile?.type !== 'video' ? tile?.thumbnail_url : null
                      const isSelected = d.day === selected
                      const style: React.CSSProperties =
                        d.state === 'moment'
                          ? { background: 'var(--navy)' }
                          : d.state === 'rest'
                            ? { background: '#FFD23F' }
                            : d.state === 'missed'
                              ? { border: '1.5px solid #B9B2A3', background: 'var(--card)' }
                              : d.state === 'today'
                                ? { border: '2px solid var(--navy)', background: 'var(--card)' }
                                : { border: '1.5px dashed #D3CBBB' }
                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => {
                            onPick(d.day)
                            onClose()
                          }}
                          aria-label={`Day ${d.day}, ${d.state === 'moment' ? 'posted' : d.state === 'rest' ? 'rest day' : d.state === 'missed' ? 'missed' : d.state === 'today' ? 'today' : 'still to come'}${d.comebackAfter ? ', comeback' : ''}`}
                          aria-pressed={isSelected}
                          className={`relative aspect-square overflow-hidden rounded-[10px] ${isSelected ? 'ring-2 ring-[var(--ink)] ring-offset-1' : ''}`}
                          style={style}
                        >
                          {thumb && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
                          )}
                          <span className={`absolute inset-x-0 bottom-0.5 z-10 text-center text-[10px] font-extrabold ${d.state === 'moment' ? 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]' : 'text-[var(--muted)]'}`}>
                            {d.state === 'rest' ? 'Rest' : d.day}
                          </span>
                          {d.comebackAfter != null && <span className="absolute right-1 top-1 z-10 size-2.5 rounded-full bg-[#FFD23F] ring-2 ring-white" aria-hidden="true" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-x-3.5 gap-y-1 px-5 pt-1 text-[12px] text-[var(--muted)]">
            <span className="flex items-center gap-1.5"><i className="block size-2.5 rounded-[3px] bg-[var(--navy)]" />Posted</span>
            <span className="flex items-center gap-1.5"><i className="block size-2.5 rounded-[3px] bg-[#FFD23F]" />Rest</span>
            <span className="flex items-center gap-1.5"><i className="block size-2.5 rounded-[3px] border-[1.5px] border-[#B9B2A3]" />Missed</span>
            <span className="flex items-center gap-1.5"><i className="block size-2.5 rounded-full bg-[#FFD23F] ring-2 ring-white" />Comeback</span>
          </div>
        </div>
      </div>
    </BodyPortal>
  )
}
