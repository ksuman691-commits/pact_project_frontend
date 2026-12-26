'use client'

import CircleMark from '@/components/brand/CircleMark'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { loginHrefForHere } from '@/lib/authNext'
import { useRouter, useParams } from 'next/navigation'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { circleDigestService, circleService, circleJoinRequestService, circleAdvancedService, circleInviteService, pactService } from '@/services/api'
import { Circle, Pact } from '@/types'
import toast from 'react-hot-toast'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import { CalendarDays, Camera, ChevronLeft, ImageIcon, Lock, Pencil, Plus, Share2, Trash2, UserPlus, Users } from 'lucide-react'
import { useSeedBackHistory } from '@/hooks/useSeedBackHistory'
import { useSmartBack } from '@/hooks/useSmartBack'
import ConfirmModal from '@/components/ConfirmModal'
import LogoSpinner from '@/components/LogoSpinner'
import CircleInviteSheet from '@/components/CircleInviteQR'
import FeedPactCard from '@/components/FeedPactCard'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory';
import { startsWhen } from '@/lib/startsWhen';
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import CircleCover from '@/components/circles/CircleCover'
import CirclePhotoScreen, { type CirclePhotoKind } from '@/components/circles/CirclePhotoScreen'
import OrbitRing from '@/components/circles/OrbitRing'
import CircleBoard from '@/components/circles/CircleBoard'
import CircleWeekCard, { CirclePeoplePanel } from '@/components/circles/CircleWeekCard'
import CircleInviteTicket from '@/components/circles/CircleInviteTicket'
import Panel from '@/components/ui/Panel'
import { SettingsButton, SettingsInfo, SettingsLink, SettingsSwitch } from '@/components/profile/SettingsGroup'

const PRIVACY_LABEL: Record<string, string> = {
  public: 'Anyone can join',
  open: 'Anyone can join',
  approval: 'Ask to join',
  private: 'Private · ask to join',
}

const COVER_BUTTON = 'flex h-11 min-w-11 items-center justify-center rounded-full border-[1.5px] border-[var(--ink)] bg-white text-[var(--ink)] transition active:scale-95'

export default function CircleDetailPage() {
  const router = useRouter(); const params = useParams(); const { user, isInitialized } = useRequireAuth(); const circleId = Number(params.id)
  // A private circle's invite link carries its key (?k=); it opens the page for someone not in it yet.
  const inviteKey = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('k') : null
  const [circle, setCircle] = useState<Circle | null>(null); const [members, setMembers] = useState<any[]>([]); const [pacts, setPacts] = useState<Pact[]>([]); const [loading, setLoading] = useState(true); const [isMember, setIsMember] = useState(false); const [inviteModal, setInviteModal] = useState(false); const [leaveModal, setLeaveModal] = useState(false); const [leaving, setLeaving] = useState(false); const [photoOpen, setPhotoOpen] = useState<CirclePhotoKind | null>(null)
  const queryClient = useQueryClient(); const [deleteModal, setDeleteModal] = useState(false); const [deletingCircle, setDeletingCircle] = useState(false)
  const [requested, setRequested] = useState(false)
  // Invited and not yet a member: Accept / Decline replaces Join or Ask to join.
  const [invite, setInvite] = useState<{ id: number; message?: string | null; invited_by?: { id: number; username: string; full_name?: string | null; avatar_url?: string | null } | null } | null>(null)
  const [answering, setAnswering] = useState<'accept' | 'decline' | null>(null)
  const [savingPrivacy, setSavingPrivacy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftDescription, setDraftDescription] = useState('')
  const [savingDetails, setSavingDetails] = useState(false)
  // Tracks which members were just nudged this session so the button can
  // flip to a disabled "Nudged" state and prevent an accidental double-send
  // — not persisted, so it resets on reload (there's no "already nudged
  // today" read endpoint yet to hydrate this from).
  const [nudgedIds, setNudgedIds] = useState<Set<number>>(new Set())
  const [capturePact, setCapturePact] = useState<any | null>(null)
  // Ended pacts fold away under the live ones.
  const [showEnded, setShowEnded] = useState(false)
  // Grid layout (mockup): a handful of members shown up front with a "See
  // all" expand toggle, rather than the full roster always rendered flat.
  useSeedBackHistory('/circles')
  const smartBack = useSmartBack('/circles')
  useEffect(() => { if (!isInitialized) return; if (!user) { router.push(loginHrefForHere()); return } (async () => { try { const c = await circleService.getById(circleId, inviteKey); setCircle(c.data); setIsMember(!!c.data?.is_member); setRequested(c.data?.my_join_request === 'pending'); setInvite(c.data?.my_invite ?? null); const [m, p] = await Promise.allSettled([circleJoinRequestService.listMembers(circleId), circleService.listPacts(circleId)]); setMembers(m.status === 'fulfilled' ? m.value.data || [] : []); setPacts(p.status === 'fulfilled' ? p.value.data || [] : []) } catch { toast.error('Failed to load circle'); router.push('/circles') } finally { setLoading(false) } })() }, [isInitialized, user, router, circleId, inviteKey])
  if (!isInitialized || loading) return <div className="flex min-h-screen items-center justify-center bg-[var(--paper)]"><LogoSpinner size={32} color="var(--navy)" /></div>
  if (!user) return null
  // Real not-found state instead of a blank screen — reachable when the load
  // effect's catch block hasn't redirected away yet (or a future change stops
  // redirecting), matching the Pact detail page's "not found" pattern.
  if (!circle) return <div className="flex min-h-screen items-center justify-center bg-[var(--paper)] px-5 text-center text-[var(--ink)]"><div><p className="font-serif text-lg">Circle not found</p><p className="mt-2 text-[13px] text-[var(--muted)]">This circle could not be loaded or is no longer available.</p><button type="button" onClick={() => router.push('/circles')} className="mt-4 h-11 rounded-full bg-[var(--navy)] px-6 text-[14px] font-semibold text-[var(--card)]">Back to circles</button></div></div>
  const isPrivateCircle = ((circle as any)?.visibility || 'public') === 'private'
  const reloadAfterJoin = async () => { const [m, p] = await Promise.allSettled([circleJoinRequestService.listMembers(circleId), circleService.listPacts(circleId)]); if (m.status === 'fulfilled') setMembers(m.value.data || []); if (p.status === 'fulfilled') setPacts(p.value.data || []) }
  const handleJoin = async () => {
    if (isPrivateCircle) {
      try { await circleJoinRequestService.sendRequest(circleId, undefined, inviteKey); setRequested(true); toast.success(`Asked to join. ${(circle as any)?.owner_username ? '@' + (circle as any).owner_username : 'The owner'} decides.`) } catch (error: any) { toast.error(error?.response?.data?.detail || 'Could not send your request') }
      return
    }
    try { await circleService.join(circleId); setIsMember(true); setCircle((prev) => (prev ? ({ ...prev, member_count: Number((prev as any).member_count || 0) + 1, is_member: true } as any) : prev)); await reloadAfterJoin(); toast.success('Joined circle') } catch (error: any) { toast.error(error?.response?.data?.detail || 'Failed to join circle') }
  }
  const answerInvite = async (accept: boolean) => {
    if (!invite || answering) return
    setAnswering(accept ? 'accept' : 'decline')
    try {
      if (accept) {
        const answered = await circleInviteService.accept(circleId, invite.id)
        setInvite(null)
        if (answered.data?.waiting_for_owner) {
          // A member invited you into a private circle: the owner lets you in.
          setRequested(true)
          toast.success(`Sent to ${(circle as any)?.owner_username ? '@' + (circle as any).owner_username : 'the owner'}. You'll hear when you're in.`)
        } else {
          setIsMember(true)
          setCircle((prev) => (prev ? ({ ...prev, member_count: Number((prev as any).member_count || 0) + 1, is_member: true } as any) : prev))
          await reloadAfterJoin()
          toast.success(`You're in ${(circle as any)?.name || 'the circle'}`)
        }
      } else {
        await circleInviteService.decline(circleId, invite.id)
        setInvite(null)
        toast.success('Invite declined')
      }
      void queryClient.invalidateQueries({ queryKey: ['circleInvites', 'mine'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.list() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.circles.all })
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Couldn't answer the invite. Try again.")
    } finally {
      setAnswering(null)
    }
  }
  const togglePrivacy = async () => {
    if (!circle || savingPrivacy) return
    const next = isPrivateCircle ? 'public' : 'private'
    setSavingPrivacy(true)
    try { const res = await circleService.setVisibility(circleId, next); setCircle(prev => prev ? { ...prev, ...res.data } as any : prev); toast.success(next === 'private' ? 'Circle is private. Everyone in it stays.' : 'Anyone can join again') } catch { toast.error('Could not change that') } finally { setSavingPrivacy(false) }
  }
  // POST /api/circles/{id}/members/{user_id}/nudge — see
  // circleAdvancedService.nudgeMember and BACKEND_SPEC_PUSH_NOTIFICATIONS.md.
  // Not live yet, same graceful-degradation convention as
  // circleAdvancedService.inviteUser: a 404 (endpoint doesn't exist) is
  // downgraded to a "not available yet" toast rather than a generic error,
  // and the button still flips to its nudged state either way so the UI is
  // fully clickable/testable ahead of the backend shipping.
  const handleNudgeMember = async (memberUserId: number) => {
    setNudgedIds((prev) => new Set(prev).add(memberUserId))
    try {
      await circleAdvancedService.nudgeMember(circleId, memberUserId)
      toast.success('Nudge sent!')
    } catch (error: any) {
      if (error?.response?.status === 404) {
        toast('Nudges are coming soon', { icon: '🔔' })
      } else {
        toast.error('Failed to send nudge')
        setNudgedIds((prev) => {
          const next = new Set(prev)
          next.delete(memberUserId)
          return next
        })
      }
    }
  }
  // Owner only. The server moves the circle's pacts out of it (they stay with their creators).
  const handleDeleteCircle = async () => {
    setDeletingCircle(true)
    try {
      await circleService.remove(circleId)
      queryClient.removeQueries({ queryKey: queryKeys.circles.detail(circleId) })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.circles.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacts.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.feed.all }),
        queryClient.invalidateQueries({ queryKey: ['my-pacts'] }),
      ])
      toast.success('Circle deleted')
      // The question's Back step has to land before the page changes, or it cancels it.
      closeThenNavigate(() => setDeleteModal(false), () => router.replace('/circles'))
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Couldn't delete this circle. Try again.")
      setDeletingCircle(false)
      setDeleteModal(false)
    }
  }
  const handleLeave = async () => { setLeaving(true); try { await circleService.leave(circleId); closeThenNavigate(() => setLeaveModal(false), () => router.push('/circles')) } catch (error: any) { toast.error(error?.response?.data?.detail || "Couldn't leave this circle. Try again."); setLeaveModal(false) } finally { setLeaving(false) } }
  const joinPactForCapture = async (pact: any) => {
    if (!pact?.can_join) return false
    try {
      await pactService.join(Number(pact.id))
      const refreshed = await circleService.listPacts(circleId)
      const nextPacts = refreshed.data || []
      setPacts(nextPacts)
      setCapturePact((current: any) => current ? (nextPacts.find((item: any) => Number(item.id) === Number(current.id)) || { ...current, is_joined_by_me: true, can_join: false, join_block_reason: 'already_joined' }) : current)
      return true
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not join this pact')
      return false
    }
  }
  const isOwner = !!user && !!circle && user.id === (circle as any).owner_id
  const showPictures = (next: { photo_url?: string | null; cover_url?: string | null }) => {
    setCircle((prev) => (prev ? { ...prev, ...next } : prev))
    // The photo is also on the Circles tab and in pickers.
    void queryClient.invalidateQueries({ queryKey: queryKeys.circles.all })
  }
  const privacyKey = ((circle as any).visibility || (circle as any).privacy || 'public') as string
  const privacyLabel = PRIVACY_LABEL[privacyKey] || 'Anyone can join'
  const startedLabel = circle.created_at ? new Date(circle.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : null
  const memberCount = circle.member_count ?? members.length
  // Big circles (50+ or run by CirclePact): the list holds only the owner, you and people you follow.
  const isBig = Boolean((circle as any).is_big)
  const isOfficial = Boolean((circle as any).is_official)
  const showedUp = members.filter((m: any) => m.sent_proof_this_week === true)
  const showedUpCount = isBig ? Number((circle as any).members_sent_proof_this_week ?? showedUp.length) : showedUp.length
  const notYet = members.filter((m: any) => m.sent_proof_this_week !== true)
  const ringMembers = [
    ...members.filter((m: any) => m.user_id === user.id),
    ...showedUp.filter((m: any) => m.user_id !== user.id),
    ...notYet.filter((m: any) => m.user_id !== user.id),
  ].map((m: any) => ({ ...m, is_you: m.user_id === user.id }))
  // Live: still running (active, not past its last day). Everything else is ended.
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
  const isLivePact = (p: any) => p.status === 'active' && (!p.end_date || String(p.end_date).slice(0, 10) >= yesterday)
  const livePacts = pacts.filter(isLivePact)
  const endedPacts = pacts.filter((p) => !isLivePact(p))
  const pactCard = (pact: any) => {
    const mine = Boolean(pact.is_joined_by_me || pact.creator_id === user.id)
    return (
      <div key={pact.id} className="-mx-4">
        <FeedPactCard pact={pact} onAddMoment={mine ? () => setCapturePact(pact) : undefined} />
      </div>
    )
  }
  const nudgeable = notYet.filter((m: any) => m.user_id !== user.id && !nudgedIds.has(m.user_id))
  const nudgeAll = async () => {
    for (const member of nudgeable) await handleNudgeMember(member.user_id)
  }
  const saveDetails = async () => {
    const name = draftName.trim()
    if (!name) return
    setSavingDetails(true)
    try {
      const res = await circleService.updateDetails(circleId, { name, description: draftDescription })
      setCircle((prev) => (prev ? ({ ...prev, ...res.data } as any) : prev))
      setEditing(false)
      toast.success('Saved')
    } catch {
      toast.error('Could not save that')
    } finally {
      setSavingDetails(false)
    }
  }
  const removeMember = async (memberId: number) => {
    try {
      await circleAdvancedService.removeMember(circleId, memberId)
      setMembers((prev) => prev.filter((m: any) => m.user_id !== memberId))
      setCircle((prev) => (prev ? ({ ...prev, member_count: Math.max(1, Number((prev as any).member_count || 1) - 1) } as any) : prev))
      toast.success('Removed from the circle')
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not remove them')
    }
  }

  const toggleDigest = async () => {
    const on = !(circle as any).my_weekly_digest
    setCircle((prev) => (prev ? ({ ...prev, my_weekly_digest: on } as any) : prev))
    try {
      await circleDigestService.set(circleId, on)
    } catch {
      setCircle((prev) => (prev ? ({ ...prev, my_weekly_digest: !on } as any) : prev))
      toast.error("Couldn't save. Try again.")
    }
  }
  const memberActions = { viewerId: Number(user.id), isMember, isOwner, nudgedIds, onNudge: (id: number) => void handleNudgeMember(id), onRemove: removeMember }
  // The week card under the buttons gives the count, so the chips on top don't say it again.
  const showsWeek = (isMember || !isPrivateCircle) && members.length > 0 && !isBig

  return <main id="main" className="min-h-screen bg-[var(--paper)] pb-[120px] text-[var(--ink)]">
    <div className="mx-auto max-w-2xl">
      <CircleCover url={circle.cover_url} className="aspect-[16/7] min-h-[172px] w-full rounded-b-[26px]">
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <button type="button" onClick={smartBack} aria-label="Go back" className={COVER_BUTTON}>
            <ChevronLeft className="h-6 w-6" strokeWidth={2} />
          </button>
          <span className="flex items-center gap-2">
            {isOwner && (
              // Small words in a small pill; the tap area around it stays 44px.
              <button type="button" onClick={() => setPhotoOpen('cover')} className="flex h-11 items-center transition active:scale-95">
                <span className="flex h-[30px] items-center gap-1 rounded-full border border-[var(--ink)] bg-white px-2.5 text-[12px] font-semibold text-[var(--ink)]">
                  <Camera className="size-[13px]" strokeWidth={2.2} aria-hidden="true" />
                  {circle.cover_url ? 'Edit cover image' : 'Add cover image'}
                </span>
              </button>
            )}
            <button type="button" onClick={() => setInviteModal(true)} aria-label="Share this circle" className={COVER_BUTTON}>
              <Share2 className="h-5 w-5" strokeWidth={1.9} />
            </button>
          </span>
        </div>
      </CircleCover>
      {/* The ring sits across the cover's bottom edge. */}
      <div className="relative -mt-[100px] flex flex-col items-center px-6 text-center">
        <OrbitRing
          name={circle.name}
          photoUrl={circle.photo_url}
          members={ringMembers}
          total={memberCount}
          active={showedUp.length}
          // Smaller than before (208) so this week's people and the pacts show without scrolling.
          size={168}
          duration="70s"
          center={isOwner ? (
            <button type="button" onClick={() => setPhotoOpen('photo')} aria-label={circle.photo_url ? "Edit the circle's photo" : 'Add a circle photo'} className="absolute left-1/2 top-1/2 z-10 size-[84px] -translate-x-1/2 -translate-y-1/2 rounded-full">
              <span className="absolute bottom-0 right-0 flex size-[26px] items-center justify-center rounded-full border border-[var(--ink)] bg-white text-[var(--ink)]">
                <Camera className="size-[13px]" strokeWidth={2.2} aria-hidden="true" />
              </span>
            </button>
          ) : null}
        />
        <h1 className="mt-3 text-balance text-[32px] font-extrabold leading-none tracking-[-0.04em]" style={{ color: '#17181D' }}>
          {circle.name}
          {isPrivateCircle && <Lock className="ml-2 inline size-5 align-[-2px]" strokeWidth={2.4} style={{ color: '#5A5C63' }} aria-label="Private circle" />}
        </h1>
        {circle.description && <p className="mt-2 max-w-[320px] text-[15px] leading-[1.45]" style={{ color: '#5A5C63' }}>{circle.description}</p>}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {isOfficial && (
            <span className="flex items-center gap-1 rounded-full px-3 py-1 text-[12.5px] font-extrabold text-white" style={{ background: '#17181D' }}>
              <CircleMark size={12} />
              Run by CirclePact
            </span>
          )}
          {!showsWeek && (
            <>
              <span className="rounded-full px-3 py-1 text-[12.5px] font-extrabold" style={showedUpCount ? { background: '#E8ECF7', color: '#1F3A93' } : { background: '#FFF1C2', color: '#6B4E00', boxShadow: 'inset 0 0 0 1px #F0D27A' }}>
                {showedUpCount ? `${showedUpCount} of ${memberCount} showed up this week` : 'Quiet this week'}
              </span>
              <span className="rounded-full px-3 py-1 text-[12.5px] font-bold" style={{ background: '#FBF8F1', border: '1px solid #DCD3C1', color: '#17181D' }}>
                {memberCount} {memberCount === 1 ? 'member' : 'members'}
              </span>
            </>
          )}
          <span className="rounded-full px-3 py-1 text-[12.5px] font-bold" style={{ background: '#FBF8F1', border: '1px solid #DCD3C1', color: '#17181D' }}>
            {privacyLabel}
          </span>
        </div>
        {startedLabel && (
          <p className="mt-2 text-[12.5px]" style={{ color: '#5A5C63' }}>
            {isOwner ? `Started by you · ${startedLabel}` : `Started ${startedLabel}${(circle as any).owner_username ? ` by @${(circle as any).owner_username}` : ''}`}
          </p>
        )}
      </div>

      <div className="mx-4 mt-5 flex gap-2.5">
        {!isMember && invite ? (
          <CircleInviteTicket
            className="w-full"
            inviterName={invite.invited_by?.full_name || (invite.invited_by?.username ? `@${invite.invited_by.username}` : 'Someone')}
            inviterAvatarUrl={invite.invited_by?.avatar_url}
            message={invite.message}
            note={isPrivateCircle ? "No need to ask: you're let straight in." : null}
            busy={answering}
            onAccept={() => void answerInvite(true)}
            onDecline={() => void answerInvite(false)}
          />
        ) : !isMember ? (
          requested ? (
            <div className="flex h-[52px] w-full items-center justify-center rounded-full border-[1.5px] border-[var(--line)] text-[15px] font-semibold text-[var(--muted)]">Requested · waiting for the owner</div>
          ) : (
            <button onClick={handleJoin} className="flex h-[52px] w-full items-center justify-center rounded-full bg-[var(--navy)] text-[16px] font-extrabold text-white transition hover:bg-[var(--navy-hover)]">{isPrivateCircle ? 'Ask to join' : 'Join circle'}</button>
          )
        ) : (
          <>
            <button onClick={() => router.push(`/pacts/create?circleId=${circleId}`)} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[15px] font-extrabold text-white">
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              {pacts.length === 0 ? 'First pact' : 'New pact'}
            </button>
            <button onClick={() => setInviteModal(true)} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-[var(--navy)] text-[15px] font-extrabold text-[var(--navy)]">
              <UserPlus className="h-4 w-4" strokeWidth={2.2} />
              Invite
            </button>
          </>
        )}
      </div>

      {/* Who showed up this week, and one button to nudge the rest, right under the circle. */}
      {showsWeek && (
        <CircleWeekCard
          className="mx-4 mt-5"
          circleName={circle.name}
          showedUp={showedUp}
          notYet={notYet}
          onNudgeAll={() => void nudgeAll()}
          onInvite={() => setInviteModal(true)}
          {...memberActions}
        />
      )}

      <div className="mx-4 mt-8">
        <h2 className="px-1 text-[22px] font-extrabold tracking-[-0.03em]">{pacts.length ? `Live pacts · ${livePacts.length}` : 'Pacts'}</h2>
        <div className="mt-3 flex flex-col gap-3.5">
          {!isMember && (isPrivateCircle || pacts.length === 0) ? (
            <p className="px-1 text-[14.5px] text-[var(--muted)]">{invite ? 'Accept the invite to see its pacts.' : isPrivateCircle ? 'Members only. Ask to join to see its pacts.' : 'Join this circle to see its pacts.'}</p>
          ) : (
            <>
              {livePacts.length === 0 && isMember && (
                <button
                  type="button"
                  onClick={() => router.push(`/pacts/create?circleId=${circleId}`)}
                  className="flex min-h-[76px] items-center gap-3.5 rounded-[22px] border-[1.5px] border-dashed border-[var(--ink)] px-4 py-3 text-left transition active:scale-[0.99]"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--navy)] text-white">
                    <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
                  </span>
                  <span className="text-[14px] leading-snug text-[var(--muted)]">
                    <b className="block text-[16px] font-extrabold tracking-[-0.01em] text-[var(--ink)]">{pacts.length === 0 ? 'Start the first pact' : 'Nothing live right now'}</b>
                    {pacts.length === 0 ? 'One thing, a set number of days, a photo each day.' : 'Start a pact and the circle sees it first.'}
                  </span>
                </button>
              )}
              {livePacts.length === 0 && !isMember && <p className="px-1 text-[14.5px] text-[var(--muted)]">Nothing live right now.</p>}
              {livePacts.map(pactCard)}
              {endedPacts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowEnded((open) => !open)}
                  aria-expanded={showEnded}
                  className="flex min-h-11 items-center justify-between rounded-full px-1 text-[15px] font-extrabold text-[var(--ink)]"
                >
                  Ended · {endedPacts.length}
                  <span className="text-[13px] font-bold text-[var(--navy)]">{showEnded ? 'Hide' : 'Show'}</span>
                </button>
              )}
              {showEnded && endedPacts.map(pactCard)}
            </>
          )}
        </div>
      </div>

      {isMember && !isBig && members.length > 1 && Number((circle as any).quiet_days ?? 0) >= 5 && (
        // A quiet circle: offer a short, shared restart instead of a guilt trip.
        <div role="region" className="cp-inline mx-4 mt-5 rounded-[22px] bg-[var(--navy)] p-[18px] text-white [--cp-inline-gap:4px] [--cp-r:22px]" aria-label="Start a sprint">
          <p className="text-[14px] font-bold text-[#D4DBFA]">Quiet for {(circle as any).quiet_days} days</p>
          <h2 className="mt-1 text-[24px] font-extrabold leading-[1.1] tracking-[-0.035em] text-white">Start a 7-day sprint together</h2>
          <p className="mt-2 text-[14.5px] leading-snug">Pick one small thing and post it for 7 days. Everyone in {circle.name} gets asked to join.</p>
          <button
            type="button"
            onClick={() => router.push(`/pacts/create?circleId=${circleId}&sprint=1`)}
            className="relative z-[4] mt-4 h-12 w-full rounded-full bg-white text-[15.5px] font-extrabold text-[var(--navy)] transition active:scale-[0.98]"
          >
            Start a sprint
          </button>
        </div>
      )}

      {isMember && <CircleBoard circleId={circleId} />}

      {isMember && isBig && (
        <Panel title="Big circle" className="mx-4 mt-5">
          <SettingsInfo icon={<Users />} title="You see people you follow" sub="And nobody gets a notification for every new pact." />
          <SettingsSwitch icon={<CalendarDays />} title="Monday summary" sub="One message a week on how the circle did." on={Boolean((circle as any).my_weekly_digest)} onToggle={() => void toggleDigest()} />
        </Panel>
      )}

      {(isMember || !isPrivateCircle) && members.length > 0 && isBig && (
        <CirclePeoplePanel className="mx-4 mt-5" members={[...showedUp, ...notYet]} others={Math.max(0, memberCount - members.length)} {...memberActions} />
      )}

      {isOwner && (
        <Panel title="Circle settings" className="mx-4 mt-5">
          {editing ? (
            <div className="flex flex-col gap-3 px-4 py-4">
              <label className="text-[14px] font-bold">
                Name
                <input value={draftName} onChange={(e) => setDraftName(e.target.value.slice(0, 120))} className="mt-1.5 h-12 w-full rounded-[14px] border-[1.5px] border-[var(--seat-border)] bg-white px-3.5 text-[16px] font-semibold outline-none focus:border-[var(--navy)]" />
              </label>
              <label className="text-[14px] font-bold">
                What it&apos;s for
                <input value={draftDescription} onChange={(e) => setDraftDescription(e.target.value.slice(0, 280))} placeholder="One line people see first" className="mt-1.5 h-12 w-full rounded-[14px] border-[1.5px] border-[var(--seat-border)] bg-white px-3.5 text-[16px] font-normal outline-none focus:border-[var(--navy)]" />
              </label>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onClick={() => setEditing(false)} className="h-12 rounded-full border-[1.5px] border-[var(--ink)] text-[15px] font-bold">Cancel</button>
                <button type="button" onClick={() => void saveDetails()} disabled={savingDetails || !draftName.trim()} className="h-12 rounded-full bg-[var(--navy)] text-[15px] font-extrabold text-white disabled:opacity-60">{savingDetails ? 'Saving…' : 'Save'}</button>
              </div>
            </div>
          ) : (
            <SettingsButton icon={<Pencil />} title="Name and what it's for" sub={circle.description || 'Say what this circle is for'} arrow onClick={() => { setDraftName(circle.name || ''); setDraftDescription(circle.description || ''); setEditing(true) }} />
          )}
          <SettingsButton icon={<ImageIcon />} title="Cover image" sub="The wide one across the top" arrow onClick={() => setPhotoOpen('cover')} />
          <SettingsButton icon={<Camera />} title="Circle photo" sub="The round one in the middle" arrow onClick={() => setPhotoOpen('photo')} />
          <SettingsSwitch icon={<Lock />} title="Private circle" sub={isPrivateCircle ? 'People ask to join and you approve.' : 'Off: anyone can join. Everyone already in stays.'} on={isPrivateCircle} busy={savingPrivacy} onToggle={() => void togglePrivacy()} />
          {isPrivateCircle && <SettingsLink href="/requests" icon={<UserPlus />} title="Join requests" sub="See who's asking to come in" />}
          <SettingsButton icon={<Trash2 />} title="Delete circle" sub="Removes it for everyone" danger onClick={() => setDeleteModal(true)} />
        </Panel>
      )}

      {isMember && !isOwner && (
        <div className="mt-10 text-center"><button onClick={() => setLeaveModal(true)} className="h-11 px-4 text-[14px] text-[var(--muted)]">Leave circle</button></div>
      )}
      {isOwner && (
        <ConfirmModal isOpen={deleteModal} onClose={() => (deletingCircle ? undefined : setDeleteModal(false))} onConfirm={handleDeleteCircle} title="Delete this circle?" description={`${circle.name} will be removed for everyone in it${(circle as any).member_count > 1 ? ` (${(circle as any).member_count} members, who'll be told)` : ''}. Pacts made here stay with the people who made them and become private. This can't be undone.`} confirmLabel="Delete circle" destructive loading={deletingCircle} />
      )}
    </div>
    {capturePact && (
      <StoryCaptureSheet
        isOpen
        onClose={() => setCapturePact(null)}
        pactId={Number(capturePact.id)}
        pactTitle={capturePact.title}
        notePrompt={dayNotePromptFor(capturePact)} metricUnit={metricUnit(capturePact?.title)} starts={startsWhen(capturePact)}
        canJoin={Boolean(capturePact.can_join)}
        onJoin={() => joinPactForCapture(capturePact)}
      />
    )}
    {isOwner && <CirclePhotoScreen kind={photoOpen} onClose={() => setPhotoOpen(null)} circle={circle} onChange={showPictures} />}
    {circle && inviteModal && <CircleInviteSheet circle={circle as any} onClose={() => setInviteModal(false)} memberIds={members.map((m: any) => Number(m.user_id))} canInvite={isMember} />}<ConfirmModal isOpen={leaveModal} onClose={() => setLeaveModal(false)} onConfirm={handleLeave} title="Leave circle?" description={`You'll lose access to ${circle.name}'s pacts until you rejoin.`} confirmLabel="Leave circle" destructive loading={leaving} /></main>
}
