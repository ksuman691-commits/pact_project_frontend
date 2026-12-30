import { Plus } from 'lucide-react'

interface Props {
  onCreatePact?: () => void
  onCreateDare?: () => void
}

function Bolt({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="var(--navy)" stroke="var(--navy)" strokeWidth={1.6} strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11h-6.5z" />
    </svg>
  )
}

/**
 * Home's two ways to start something, in words (owner, 30 Dec 2026: a bare + and bolt didn't say
 * what they make). Each line under the name leads into the first question of the screen it opens:
 * "Who sees it?" for a pact, "Who's brave enough?" for a dare. Narrow phones get the short line.
 */
export function CreateRow({ onCreatePact, onCreateDare }: Props) {
  if (!onCreatePact && !onCreateDare) return null
  const button = 'flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-full pl-1.5 pr-2 text-left transition active:scale-[0.98] max-[379px]:gap-1.5 max-[379px]:pr-1'
  const disc = 'flex size-9 shrink-0 max-[379px]:size-8 items-center justify-center rounded-full bg-white'
  const name = 'block truncate text-[14px] font-bold leading-[18px]'
  const line = 'block truncate text-[11.5px] font-medium leading-[15px]'
  return (
    <div role="group" aria-label="Start something" className="flex gap-2">
      {onCreatePact && (
        <button type="button" onClick={onCreatePact} className={`${button} bg-[var(--pact-btn)] text-white`}>
          <span className={disc}>
            <span className="cp-pact-turn flex">
              <Plus className="size-5 text-[var(--navy)]" strokeWidth={3} aria-hidden="true" />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className={name}>Make a pact</span>
            <span className={line}>
              Who sees <span className="max-[359px]:hidden">you do </span>it?
            </span>
          </span>
        </button>
      )}
      {onCreateDare && (
        <button type="button" onClick={onCreateDare} className={`${button} bg-[var(--dare-btn)] text-[var(--ink)]`}>
          <span className={disc}>
            <span className="cp-dare-zap flex">
              <Bolt size={19} />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className={name}>Send a dare</span>
            <span className={line}>
              Who&apos;s brave<span className="max-[359px]:hidden"> enough</span>?
            </span>
          </span>
        </button>
      )}
    </div>
  )
}

/** The same two in the bar Home's top folds into: small, with one word under each. */
export default function QuickCreateButtons({ onCreatePact, onCreateDare }: Props) {
  const button = 'flex h-11 w-11 shrink-0 flex-col items-center justify-between rounded-[14px] transition active:scale-95'
  const disc = 'flex size-[30px] items-center justify-center rounded-full'
  const word = 'text-[11px] font-semibold leading-[13px] text-[var(--ink)]'
  return (
    <>
      {onCreatePact && (
        <button type="button" onClick={onCreatePact} className={button} aria-label="Pact: make a new one">
          <span className={`${disc} bg-[var(--pact-btn)]`}>
            <Plus className="size-4 text-white" strokeWidth={3} aria-hidden="true" />
          </span>
          <span className={word}>Pact</span>
        </button>
      )}
      {onCreateDare && (
        <button type="button" onClick={onCreateDare} className={button} aria-label="Dare: send one">
          <span className={`${disc} bg-[var(--dare-btn)]`}>
            <Bolt size={15} />
          </span>
          <span className={word}>Dare</span>
        </button>
      )}
    </>
  )
}
