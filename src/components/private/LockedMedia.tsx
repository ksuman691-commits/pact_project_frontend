'use client'

import { useState } from 'react'
import { IndianRupee, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import TipSheet from '@/components/tips/TipSheet'
import { useQuery } from '@tanstack/react-query'
import { getMyWatching } from '@/lib/api/access'
import { useAuthStore } from '@/store/auth'
import { useAskToWatch, useWithdrawAsk } from '@/hooks/usePactAccess'
import { useUserTipInfo } from '@/hooks/useTips'

interface LockedMediaProps {
  pact: any
  /** 'card' sits in a feed card (4:3); 'page' fills the pact page's media area. */
  variant?: 'card' | 'page'
  className?: string
}

/**
 * What someone sees on a private pact they haven't been let into: the pact's
 * outline without the photos, and a way to ask. A tip can go with the ask so
 * the creator sees who's backing them.
 */
export default function LockedMedia({ pact, variant = 'card', className = '' }: LockedMediaProps) {
  const pactId = Number(pact?.id)
  const status: string = pact?.media_access || 'none'
  const creatorName = String(pact?.creator_full_name || pact?.creator_username || 'The creator')
  const firstName = creatorName.split(' ')[0]
  const moments = Number(pact?.proof_count ?? 0)
  const ask = useAskToWatch(pactId)
  const withdraw = useWithdrawAsk(pactId)
  const [tipOpen, setTipOpen] = useState(false)
  const tipsKnownOff = pact?.creator_tips_enabled === false
  const { data: tipInfo } = useUserTipInfo(tipsKnownOff ? null : pact?.creator_id)
  const price: number | null = pact?.watch_price ?? null
  const pending = status === 'pending'
  const { user } = useAuthStore()
  // Same list as Pacts → Watching: it knows whether the creator has gone a week without answering.
  const { data: noAnswer } = useQuery({
    queryKey: ['my-watching', user?.id],
    queryFn: getMyWatching,
    enabled: Boolean(user) && pending && price != null,
    select: (mine) => mine.requests.some((r) => r.pact_id === pactId && r.unconfirmed),
  })
  const said_no = status === 'denied' || status === 'revoked'

  const askNow = async (tipId?: number) => {
    try {
      const result = await ask.mutateAsync(tipId ? { tip_id: tipId } : {})
      toast.success(result?.status === 'approved' ? 'You’re in' : price ? `Sent. ${firstName} lets you in once it arrives.` : `Asked ${firstName}`)
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Couldn't send that. Try again.")
    }
  }

  const stop = (event: React.MouseEvent) => event.stopPropagation()

  return (
    <div
      onClick={stop}
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden px-6 text-center ${variant === 'card' ? 'aspect-[4/3]' : 'h-full min-h-[280px]'} ${className}`}
      style={{ background: 'radial-gradient(120% 90% at 25% 15%, #2E4DB3 0%, #243B70 55%, #1B2D57 100%)', color: '#FFFFFF' }}
    >
      <span className="flex size-14 items-center justify-center rounded-full" style={{ background: 'rgba(255,255,255,0.12)', border: '0.5px solid rgba(255,255,255,0.35)' }}>
        <Lock className="size-6" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <div className="mt-3 text-[16px] font-extrabold tracking-[-0.01em]" style={{ color: '#FFFFFF' }}>Private pact</div>
      <div className="mt-1 max-w-[280px] text-[12.5px] leading-snug" style={{ color: 'rgba(255,255,255,0.82)' }}>
        {moments > 0 ? `${moments} ${moments === 1 ? 'moment' : 'moments'} · ` : ''}
        {pending
          ? price
            ? noAnswer
              ? `You said you paid ₹${price}. ${firstName} hasn't said if it arrived. Check the payment in your UPI app, then ask ${firstName}.`
              : `${firstName} lets you in once your ₹${price} arrives.`
            : `You asked. ${firstName} decides who watches.`
          : said_no
            ? `${firstName} hasn't let you in.`
            : price
              ? `₹${price} to watch, paid straight to ${firstName}.`
              : `${firstName} shares these with people they let in.`}
      </div>

      {pending ? (
        <div className="mt-4 flex flex-col items-center gap-1">
          <span className="flex h-11 items-center rounded-full px-5 text-[13px] font-extrabold" style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF' }}>
            {noAnswer ? 'Paid, not confirmed' : `Waiting for ${firstName}`}
          </span>
          {!price && (
            <button type="button" onClick={() => withdraw.mutate()} className="h-10 px-3 text-[12.5px] font-bold" style={{ color: 'rgba(255,255,255,0.78)' }}>
              Cancel request
            </button>
          )}
        </div>
      ) : price ? (
        <div className="mt-4 w-full max-w-[300px]">
          <button
            type="button"
            onClick={() => (tipInfo ? setTipOpen(true) : toast.error(`${firstName} hasn't set up payments yet`))}
            className="flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-[14px] font-extrabold"
            style={{ background: '#FFFFFF', color: '#243B70' }}
          >
            <IndianRupee className="size-4" strokeWidth={2.6} aria-hidden="true" />
            Watch for ₹{price}
          </button>
        </div>
      ) : (
        <div className="mt-4 flex w-full max-w-[300px] gap-2">
          <button
            type="button"
            onClick={() => void askNow()}
            disabled={ask.isPending}
            className="h-11 flex-1 rounded-full text-[13px] font-extrabold disabled:opacity-60"
            style={{ background: '#FFFFFF', color: '#243B70' }}
          >
            {said_no ? 'Ask again' : 'Ask to watch'}
          </button>
        </div>
      )}

      {tipInfo && (
        <TipSheet
          open={tipOpen}
          onClose={() => setTipOpen(false)}
          tip={tipInfo}
          context={pact?.title}
          pactId={pactId}
          creatorName={creatorName}
          creatorAvatarUrl={pact?.creator_avatar_url || pact?.creatorAvatarUrl}
          onClaimed={(tip) => void askNow(tip.id)}
          fixedAmount={price}
        />
      )}
    </div>
  )
}
