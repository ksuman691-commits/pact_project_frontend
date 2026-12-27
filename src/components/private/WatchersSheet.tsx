'use client'

import { AvatarFlame } from '@/components/fire/LivingFlame'
import { getInitials } from '@/components/Avatar'
import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import PriceChooser from '@/components/private/PriceChooser'
import { SettingsSwitch } from '@/components/profile/SettingsGroup'
import Sheet, { SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { useResolveWatcher, useSetPactPrivate, useUpdateWatchSettings, useWatchers } from '@/hooks/usePactAccess'
import type { AccessRow } from '@/lib/api/access'
import { showUpiRef } from '@/lib/upi'

const INK = '#20232B'
const MUTED = '#5F6572'
const NAVY = '#243B70'
const LINE = '#CDD1D8'

function Face({ row }: { row: AccessRow }) {
  const name = row.user.full_name || row.user.username
  return (
    <span className="relative flex shrink-0">
      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-[13px] font-extrabold" style={{ background: 'var(--pacts-bg)', color: 'var(--navy)' }}>
        {row.user.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.user.avatar_url} alt="" className="size-full object-cover" />
        ) : (
          getInitials(name)
        )}
      </span>
      {row.user.on_fire && <AvatarFlame size={40} />}
    </span>
  )
}

function TipLine({ row }: { row: AccessRow }) {
  if (!row.tip) return null
  const confirmed = row.tip.status === 'confirmed'
  return (
    <>
      <span className="mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] font-bold" style={{ background: confirmed ? '#E3F1E8' : '#E9EEF8', color: confirmed ? '#2E7D4F' : NAVY }}>
        ₹{row.tip.amount ?? ''} tip · {row.tip.code} · {confirmed ? 'received' : 'check your UPI'}
      </span>
      {row.tip.upi_ref && !confirmed && <span className="mt-1 block text-[12.5px] tabular-nums" style={{ color: MUTED }}>UPI reference {showUpiRef(row.tip.upi_ref)}</span>}
    </>
  )
}

/**
 * The creator's control room for a pact: make it private, let people in,
 * turn them away or take access back.
 */
export default function WatchersSheet({ open, onClose, pactId, mediaLocked, watchPrice = null, inCircle = false }: { open: boolean; onClose: () => void; pactId: number; mediaLocked: boolean; watchPrice?: number | null; watchAutoApprove?: boolean; inCircle?: boolean }) {
  const router = useRouter()
  // Tapping a watcher (or someone asking) opens their profile, so you can see who they are first.
  const openProfile = (row: AccessRow) => closeThenNavigate(onClose, () => router.push(`/profile/${encodeURIComponent(row.user.username)}`))
  const watchers = useWatchers(pactId, open)
  const resolve = useResolveWatcher(pactId)
  const setPrivate = useSetPactPrivate(pactId)
  const saveSettings = useUpdateWatchSettings(pactId)
  const [price, setPrice] = useState<number | null>(watchPrice)
  const [askKeep, setAskKeep] = useState(false)
  // The price stays tucked away so the people waiting on you come first.
  const [editPrice, setEditPrice] = useState(false)
  useEffect(() => {
    if (!open) return
    setAskKeep(false)
    setEditPrice(false)
    setPrice(watchPrice)
  }, [open, watchPrice])
  // No saving a lock without a price: free moments are just open.
  const settingsChanged = price != null && price !== watchPrice
  const saveWatch = async () => {
    try {
      await saveSettings.mutateAsync({ watch_price: price })
      toast.success(price != null ? `₹${price} to watch` : 'Free to ask')
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not save the price')
      setPrice(watchPrice)
    }
  }

  const locked = watchers.data?.media_locked ?? mediaLocked
  const pending = watchers.data?.pending ?? []
  const approved = watchers.data?.approved ?? []
  // Once someone has paid and is waiting or let in, the pact stays private at that price.
  const hasPaid = [...pending, ...approved].some((row) => row.tip)

  const act = async (row: AccessRow, action: 'approve' | 'deny' | 'revoke') => {
    try {
      await resolve.mutateAsync({ userId: row.user.id, action })
    } catch {
      toast.error('Could not update that')
    }
  }

  // Locking always comes with a price: free moments are simply open.
  const lock = async (next: boolean, keepMembers = true) => {
    setAskKeep(false)
    try {
      let shown = price ?? 21
      if (next) {
        const saved = await saveSettings.mutateAsync({ media_locked: true, watch_price: shown, keep_members: keepMembers })
        // The server may keep the price people already paid instead of the one asked for.
        shown = saved?.watch_price ?? shown
        setPrice(shown)
      } else {
        await setPrivate.mutateAsync({ locked: false })
      }
      await watchers.refetch()
      toast.success(!next ? 'Open again. Everyone who sees it watches free.' : inCircle ? (keepMembers ? `₹${shown} to watch. Current circle members keep watching.` : `₹${shown} to watch, for everyone from now.`) : `Private again · ₹${shown} to watch`)
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not change that')
      void watchers.refetch()
    }
  }
  // Locking a circle pact asks once whether the people already in the circle keep watching.
  const toggle = () => (!locked && inCircle ? setAskKeep(true) : void lock(!locked))

  return (
    <Sheet open={open} onClose={onClose} label="Who can watch">
      <SheetTitle>Who can watch</SheetTitle>
      <SheetGroup>
        <SettingsSwitch
          icon={<Lock />}
          title="Private pact"
          sub={locked ? (hasPaid ? 'People have paid to watch, so it stays private.' : 'People pay to watch. You, people in the pact and buyers see the moments.') : hasPaid ? 'People already paid to watch. Turn this back on to keep it private.' : 'Free: anyone who can see the pact watches. Turn on to charge for it.'}
          on={locked}
          busy={setPrivate.isPending || saveSettings.isPending || (locked && hasPaid)}
          onToggle={toggle}
        />
      </SheetGroup>
      <div>
        {askKeep && !locked && (
          <div className="mb-3.5 rounded-[20px] p-3.5" style={{ background: '#FFFFFF', border: `2px solid ${INK}` }}>
            <div className="text-[13.5px] font-extrabold" style={{ color: INK }}>People already in the circle</div>
            <div className="mt-0.5 text-[12.5px] leading-snug" style={{ color: MUTED }}>New people always ask or pay. Choose for everyone in the circle today.</div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" disabled={saveSettings.isPending} onClick={() => void lock(true, true)} className="min-h-11 rounded-full px-2 text-[12.5px] font-bold disabled:opacity-60" style={{ background: '#ECEEF2', color: INK }}>
                Keep them watching
              </button>
              <button type="button" disabled={saveSettings.isPending} onClick={() => void lock(true, false)} className="min-h-11 rounded-full px-2 text-[12.5px] font-bold disabled:opacity-60" style={{ background: NAVY, color: '#FFFFFF' }}>
                Everyone pays
              </button>
            </div>
          </div>
        )}

        {locked && (
          <>
            {editPrice || price == null || settingsChanged ? (
              <div className="rounded-[20px] p-3.5" style={{ background: '#FFFFFF', border: `0.5px solid ${LINE}` }}>
                <PriceChooser price={price} onPrice={setPrice} disabled={saveSettings.isPending} lockPrice={hasPaid} />
                {!hasPaid && <div className="mt-2 text-[12.5px] leading-snug" style={{ color: MUTED }}>A new price only applies to people who ask from now on. Anyone already waiting keeps what they paid.</div>}
                {settingsChanged && (
                  <button type="button" onClick={() => void saveWatch()} disabled={saveSettings.isPending} className="mt-3 h-11 w-full rounded-full text-[13px] font-bold disabled:opacity-60" style={{ background: NAVY, color: '#FFFFFF' }}>
                    {saveSettings.isPending ? 'Saving…' : 'Save'}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex min-h-[62px] items-center gap-3 rounded-[20px] px-3.5 py-2" style={{ background: '#FFFFFF', border: `0.5px solid ${LINE}` }}>
                <span className="min-w-0 flex-1 text-[13px] font-bold" style={{ color: INK }}>
                  ₹{price} to watch
                  <span className="font-medium" style={{ color: MUTED }}> · you confirm each payment</span>
                </span>
                <button type="button" onClick={() => setEditPrice(true)} className="h-11 rounded-full px-4 text-[13px] font-extrabold" style={{ color: NAVY, border: `0.5px solid ${LINE}`, background: '#FFFFFF' }}>
                  {hasPaid ? 'Access' : 'Edit price'}
                </button>
              </div>
            )}
            <div className="mt-5 text-[13px] font-extrabold" style={{ color: INK }}>Asking to watch{pending.length ? ` · ${pending.length}` : ''}</div>
            {pending.length === 0 ? (
              <div className="mt-2 rounded-[16px] px-4 py-5 text-center text-[12.5px]" style={{ border: `0.5px dashed ${LINE}`, color: MUTED }}>
                No one is waiting. Followers, circle members and visitors ask or pay here.
              </div>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                {pending.map((row) => (
                  <div key={row.user.id} className="rounded-[18px] p-3" style={{ background: '#FFFFFF', border: `0.5px solid ${LINE}` }}>
                    <div className="flex items-start gap-3">
                      <button type="button" onClick={() => openProfile(row)} aria-label={`Open ${row.user.full_name || row.user.username}'s profile`} className="shrink-0 rounded-full">
                        <Face row={row} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => openProfile(row)} className="block max-w-full text-left">
                          <span className="block truncate text-[13.5px] font-bold" style={{ color: INK }}>{row.user.full_name || row.user.username}</span>
                          <span className="block truncate text-[12.5px]" style={{ color: MUTED }}>@{row.user.username}</span>
                        </button>
                        {row.note && <div className="mt-1 text-[12.5px]" style={{ color: INK }}>“{row.note}”</div>}
                        <TipLine row={row} />
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button type="button" disabled={resolve.isPending} onClick={() => void act(row, 'deny')} className="h-11 rounded-full text-[13px] font-bold disabled:opacity-60" style={{ background: '#ECEEF2', color: INK }}>
                        {row.tip ? 'Didn’t arrive' : 'Not now'}
                      </button>
                      <button type="button" disabled={resolve.isPending} onClick={() => void act(row, 'approve')} className="h-11 rounded-full text-[13px] font-bold disabled:opacity-60" style={{ background: NAVY, color: '#FFFFFF' }}>
                        {row.tip ? `Received ₹${row.tip.amount ?? ''} · let in` : 'Let them watch'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 text-[13px] font-extrabold" style={{ color: INK }}>Can watch{approved.length ? ` · ${approved.length}` : ''}</div>
            <div className="mt-1 text-[12.5px]" style={{ color: MUTED }}>People in the pact always can. These are viewers you let in, from anywhere.</div>
            {approved.length === 0 ? (
              <div className="py-4 text-[12.5px]" style={{ color: MUTED }}>Nobody extra yet.</div>
            ) : (
              <div className="mt-2 flex flex-col">
                {approved.map((row) => (
                  <div key={row.user.id} className="flex min-h-14 items-center gap-3 py-1">
                    <button type="button" onClick={() => openProfile(row)} aria-label={`Open ${row.user.full_name || row.user.username}'s profile`} className="shrink-0 rounded-full">
                      <Face row={row} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => openProfile(row)} className="block max-w-full truncate text-left text-[13px] font-bold" style={{ color: INK }}>{row.user.full_name || row.user.username}</button>
                      <TipLine row={row} />
                    </div>
                    <button type="button" onClick={() => void act(row, 'revoke')} disabled={resolve.isPending} className="h-11 rounded-full px-4 text-[13px] font-bold disabled:opacity-60" style={{ color: MUTED, border: `0.5px solid ${LINE}` }}>
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
