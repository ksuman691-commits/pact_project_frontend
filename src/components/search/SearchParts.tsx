'use client'

/** The pieces both searches share: Home's (people, pacts, circles) and the one in each tab. */
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'

/** The text with the part that matched in navy. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.replace(/^#/, '').trim()
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent text-[var(--navy)]">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  )
}

/** The box: 48px, 16px text so iPhone doesn't zoom, a clear button once there's something to clear. */
export const SearchField = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: string; onChange: (next: string) => void; label: string; onSubmit?: () => void; ring?: boolean }>(function SearchField(
  { value, onChange, label, onSubmit, ring = true, ...rest },
  ref,
) {
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.()
      }}
      className={`flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full pl-4 pr-0.5 text-[var(--ink)] ${ring ? 'bg-white' : 'bg-[#F1F3F7]'} ${ring ? 'border border-[var(--hairline)] focus-within:border-[var(--navy)] focus-within:shadow-[inset_0_0_0_0.75px_var(--navy)]' : ''}`}
    >
      <Search className={`size-5 shrink-0 ${ring ? 'text-[var(--navy)]' : 'text-[var(--muted)]'}`} strokeWidth={2.2} aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={80}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
        className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] font-medium !outline-none ring-0 placeholder:font-normal placeholder:text-[#6B6D74] focus:ring-0 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear" className="flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)]">
          <X className="size-[18px]" strokeWidth={2.4} />
        </button>
      )}
    </form>
  )
})

export function SearchSection({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <div className="flex min-h-8 items-center justify-between px-0.5">
        <h3 className="text-[14px] font-extrabold tracking-[-0.0075em]">{title}</h3>
        {right}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

export function SearchList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-[#ECEEF2] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white">{children}</ul>
}

/** A square photo, with the day (or an initial) behind it until it loads or when there's none. */
export function SearchThumb({ url, text, tone = 'navy', round = false }: { url?: string | null; text: ReactNode; tone?: 'navy' | 'circle'; round?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex size-12 shrink-0 items-center justify-center overflow-hidden text-[14.5px] font-extrabold tabular-nums ${round ? 'rounded-full' : 'rounded-[14px]'}`}
      style={tone === 'circle' ? { background: 'var(--circles)', color: 'var(--ink)' } : { background: '#E9EEF8', color: 'var(--pacts-ink)' }}
    >
      {text}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none' }} />
      )}
    </span>
  )
}

/** One result. The row opens it; `action` is a button of its own on the right, a chevron when there's none. */
export function SearchRow({ lead, title, sub, query = '', onOpen, action }: { lead: ReactNode; title: string; sub?: ReactNode; query?: string; onOpen: () => void; action?: ReactNode }) {
  return (
    <li className="flex min-h-[66px] items-center pr-2.5">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-2.5 pr-2 text-left">
        {lead}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-[14px] font-bold leading-snug">
            <Highlight text={title} query={query} />
          </span>
          {sub && <span className="block truncate text-[12.5px] text-[var(--muted)]">{sub}</span>}
        </span>
        {!action && <ChevronRight className="mr-1 size-[18px] shrink-0 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />}
      </button>
      {action}
    </li>
  )
}

/** Join, Follow: does it here, then says what it did. */
export function RowAction({ label, doneLabel, done, busy, tone = 'navy', onClick, name }: { label: string; doneLabel: string; done: boolean; busy: boolean; tone?: 'navy' | 'circle'; onClick: () => void; name: string }) {
  if (done) return <span className="shrink-0 px-2 text-[13px] font-bold text-[var(--muted)]" role="status">{doneLabel}</span>
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={`${label} ${name}`}
      className="h-11 shrink-0 rounded-full px-4 text-[13px] font-bold transition active:scale-95 disabled:opacity-60"
      style={tone === 'circle' ? { background: 'var(--circles)', color: 'var(--ink)' } : { background: '#E9EEF8', color: 'var(--pacts-ink)' }}
    >
      {busy ? '…' : label}
    </button>
  )
}
