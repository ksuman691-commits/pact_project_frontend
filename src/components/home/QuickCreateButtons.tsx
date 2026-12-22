import { Plus } from 'lucide-react'

const hit = 'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95'

/**
 * Home's two round buttons: start a pact (cobalt) and dare someone (yellow). Both carry a
 * 2px ink edge, because flat yellow has almost no contrast against the paper background
 * (option B, 22 Dec 2026, https://claude.ai/artifact/RSu8rNiEgz2gUUwa5VCbZ5). Used by the
 * full top bar and by the bar it folds into. `still` drops the take-turns animation.
 */
export default function QuickCreateButtons({ onCreatePact, onCreateDare, still = false }: { onCreatePact?: () => void; onCreateDare?: () => void; still?: boolean }) {
  return (
    <>
      {onCreatePact && (
        <button type="button" onClick={onCreatePact} className={hit} aria-label="Start a new pact">
          <span className={`${still ? '' : 'cp-pact-pulse'} flex size-10 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--pact-btn)]`}>
            <span className={`${still ? '' : 'cp-pact-turn'} flex`}>
              <Plus className="size-5 text-white" strokeWidth={3} aria-hidden="true" />
            </span>
          </span>
        </button>
      )}
      {onCreateDare && (
        <button type="button" onClick={onCreateDare} className={hit} aria-label="Dare someone">
          <span className={`${still ? '' : 'cp-dare-glow'} flex size-10 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--dare-btn)]`}>
            <span className={`${still ? '' : 'cp-dare-zap'} flex`}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="var(--ink)" stroke="var(--ink)" strokeWidth={1.6} strokeLinejoin="round" aria-hidden="true">
                <path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11h-6.5z" />
              </svg>
            </span>
          </span>
        </button>
      )}
    </>
  )
}
