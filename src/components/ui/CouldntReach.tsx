import { WifiOff } from 'lucide-react'
import DetailPageHeader from '@/components/DetailPageHeader'
import EmptyTicket from '@/components/ui/EmptyTicket'

/** The server didn't answer. Not the same as "it isn't here": nothing is known about the page yet. */
export default function CouldntReach({ backHref, onRetry }: { backHref: string; onRetry: () => void }) {
  return (
    <>
      <DetailPageHeader title="Couldn't load" backHref={backHref} maxWidthClassName="max-w-md" />
      <div className="flex min-h-[calc(100dvh-60px)] items-center justify-center bg-[var(--paper)] px-4">
        <div className="w-full max-w-sm">
          <EmptyTicket tone="over" icon={<WifiOff className="size-8" strokeWidth={1.9} aria-hidden="true" />} title="Couldn't reach CirclePact" body="The server is taking too long to answer. Check your connection and try again.">
            <button type="button" onClick={onRetry} className="h-12 rounded-full bg-[var(--navy)] px-7 text-[13.5px] font-extrabold text-white">
              Try again
            </button>
          </EmptyTicket>
        </div>
      </div>
    </>
  )
}

/** Still trying: most often the server is waking up, which takes up to a minute. */
export function StillConnecting() {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-1/2 z-30 flex justify-center px-6">
      <span className="mt-12 rounded-full bg-black/60 px-4 py-2 text-[12.5px] font-semibold text-white backdrop-blur">Connecting… this can take up to a minute</span>
    </div>
  )
}
