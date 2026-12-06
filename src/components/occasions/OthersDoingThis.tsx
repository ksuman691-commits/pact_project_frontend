'use client'

import { suggestionService } from '@/services/api'
import { useSuggestions } from '@/hooks/useSuggestions'

/**
 * Under "Your pact is live": pacts like the one just started (suggestions, surface=similar).
 * Only what the server's rule zero allows: Everyone pacts, or followers-only pacts of people you follow.
 * Hidden when there's nothing to show.
 */
export default function OthersDoingThis({ pactId, onPick }: { pactId: number; onPick: (pactId: number) => void }) {
  const { data } = useSuggestions('similar', pactId, 6)
  const items = (data || []).filter((item) => item?.pact?.id != null && Number(item.pact.id) !== pactId)
  if (items.length === 0) return null

  return (
    <section aria-labelledby="others-doing-this" className="mt-6 w-full max-w-[360px] text-left">
      <h3 id="others-doing-this" className="mb-2 text-[13px] font-bold uppercase tracking-[0.12em] text-white/75">
        Others doing this
      </h3>
      <div className="scrollbar-hide -mx-6 flex gap-2.5 overflow-x-auto px-6 pb-1">
        {items.map((item) => {
          const pact = item.pact
          const id = Number(pact.id)
          const name = pact.creator_full_name || (pact.creator_username ? `@${pact.creator_username}` : 'Someone')
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                void suggestionService.event(id, 'open')
                onPick(id)
              }}
              className="w-[168px] shrink-0 rounded-[16px] px-3 py-2.5 text-left active:scale-[0.98]"
              style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.18)' }}
            >
              <span className="line-clamp-2 text-[14px] font-extrabold leading-snug text-white">{pact.title}</span>
              <span className="mt-1 block truncate text-[12px] font-semibold text-white/70">{name}</span>
              <span className="mt-1 line-clamp-2 block text-[12px] font-bold leading-snug" style={{ color: '#FFD23F' }}>
                {item.reason}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
