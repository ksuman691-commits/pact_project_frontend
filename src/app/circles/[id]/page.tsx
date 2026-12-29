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
import DetailPageHeader from '@/components/DetailPageHeader'
import CouldntReach, { StillConnecting } from '@/components/ui/CouldntReach'
import EmptyTicket from '@/components/ui/EmptyTicket'
import { isTransientError, untilServerAnswers } from '@/lib/transient'
import CircleInviteSheet from '@/components/CircleInviteQR'
import FeedPactCard from '@/components/FeedPactCard'
import { dayNotePromptFor, metricUnit } from '@/lib/pactStory';
import { startsWhen } from '@/lib/startsWhen';
import StoryCaptureSheet from '@/components/stories/StoryCaptureSheet'
import type { PostStart } from '@/components/pacts/PostChoices'
import { textAudience } from '@/lib/api/pactTexts'
import CircleCover from '@/components/circles/CircleCover'
import CirclePhotoScreen, { type CirclePhotoKind } from '@/components/circles/CirclePhotoScreen'
import OrbitRing from '@/components/circles/OrbitRing'
import CircleBoard from '@/components/circles/CircleBoard'
import CircleWeekCard, { CirclePeoplePanel } from '@/components/circles/CircleWeekCard'
import ProfileLink from '@/components/ProfileLink'
import CircleInviteTicket from '@/components/circles/CircleInviteTicket'
import Panel from '@/components/ui/Panel'
import { SettingsButton, SettingsInfo, SettingsLink, SettingsSwitch } from '@/components/profile/SettingsGroup'

const PRIVACY_LABEL: Record<string, string> = {
  public: 'Anyone can join',
  open: 'Anyone can join',
  approval: 'Ask to join',
  private: 'Private · ask to join',
}

const COVER_BUTTON = 'flex h-11 min-w-11 items-center justify-center rounded-full border border-[var(--edge-btn)] bg-white text-[var(--ink)] transition active:scale-95'

export default function CircleDetailPage() {
  const router = useRouter(); const params = useParams(); const { user, isInitialized } = useRequireAuth(); const circleId = Number(params.id)
  // A private circle's invite link carries its key (?k=); it opens the page for someone not in it yet.
  const inviteKey = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('k') : null
  const [circle, setCircle] = useState<Circle | null>(null); const [members, setMembers] = useState<any[]>([]); const [pacts, setPacts] = useState<Pact[]>([]); const [loading, setLoading] = useState(true); const [isMember, setIsMember] = useState(false); const [inviteModal, setInviteModal] = useState(false); const [leaveModal, setLeaveModal] = useState(false); const [leaving, setLeaving] = useState(false); const [photoOpen, setPhotoOpen] = useState<CirclePhotoKind | null>(null)
  const queryClient = useQueryClient(); const [deleteModal, setDeleteModal] = useState(false); const [deletingCircle, setDeletingCircle] = useState(false)
  const [requested, setRequested] = useState(false)
  // Invited and not yet a member: Accept / Decline replaces Join or Ask to join.
  const [invite, setInvite] = useState<{ id: number; message?: string | null; invited_by?: { id: number; username: string; full_name?: string | null; avatar_url?: string | null; on_fire?: boolean | null } | null } | null>(null)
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
  const [postStart, setPostStart] = useState<PostStart | null>(null)
  // Ended pacts fold away under the live ones.
  const [showEnded, setShowEnded] = useState(false)
  // Grid layout (mockup): a handful of members shown up front with a "See
  // all" expand toggle, rather than the full roster always rendered flat.
  useSeedBackHistory('/circles')
  const smartBack = useSmartBack('/circles')
  // 'offline': the server never answered. 'missing': it did, and there's nothing here for you.
  const [problem, setProblem] = useState<'offline' | 'missing' | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!isInitialized) return
    if (!user) {
      router.push(loginHrefForHere())
      return
    }
    let gone = false
    const load = async () => {
      try {
        // A bad signal or a waking server isn't an answer: keep asking for a while.
        const c = await untilServerAnswers(
          () => (gone ? Promise.reject({ code: 'ERR_CANCELED' }) : circleService.getById(circleId, inviteKey)),
          () => !gone && setConnecting(true),
          75_000,
        )
        const [m, p] = await Promise.allSettled([circleJoinRequestService.listMembers(circleId), circleService.listPacts(circleId)])
        if (gone) return
        setCircle(c.data)
        setIsMember(!!c.data?.is_member)
        setRequested(c.data?.my_join_request === 'pending')
        setInvite(c.data?.my_invite ?? null)
        setMembers(m.status === 'fulfilled' ? m.value.data || [] : [])
        setPacts(p.status === 'fulfilled' ? p.value.data || [] : [])
        setProblem(null)
      } catch (error) {
        if (!gone) setProblem(isTransientError(error) ? 'offline' : 'missing')
      } finally {
        if (!gone) {
          setConnecting(false)
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      gone = true
    }
  }, [isInitialized, user, router, circleId, inviteKey, attempt])
  if (!isInitialized || loading) return <div className="flex min-h-screen items-center justify-center bg-[var(--paper)]"><LogoSpinner size={32} color="var(--navy)" />{connecting && <StillConnecting />}</div>
  if (!user) return null
  if (!circle && problem === 'offline') return <CouldntReach backHref="/circles" onRetry={() => { setProblem(null); setLoading(true); setAttempt((n) => n + 1) }} />
  if (!circle) return (
    <>
      <DetailPageHeader title="Circle not found" backHref="/circles" maxWidthClassName="max-w-md" />
      <div className="flex min-h-[calc(100dvh-60px)] items-center justify-center bg-[var(--paper)] px-4">
        <div className="w-full max-w-sm">
          <EmptyTicket tone="over" title="This circle isn't here" body="It may have been deleted, or it's private. If someone sent you here, ask them for an invite.">
            <button type="button" onClick={() => router.push('/circles')} className="h-12 rounded-full bg-[var(--navy)] px-7 text-[13.5px] font-extrabold text-white">Go to Circles</button>
          </EmptyTicket>
        </div>
      </div>
    </>
  )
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
        <FeedPactCard pact={pact} fit onAddMoment={mine ? (start) => { setPostStart(start); setCapturePact(pact) } : undefined} />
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
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.circles.all, 'leaderboard', circleId] })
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
                <span className="flex h-[30px] items-center gap-1 rounded-full border border-[var(--edge-btn)] bg-white px-2.5 text-[12px] font-semibold text-[var(--ink)]">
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
              <span className="absolute bottom-0 right-0 flex size-[26px] items-center justify-center rounded-full border border-[var(--edge-btn)] bg-white text-[var(--ink)]">
                <Camera className="size-[13px]" strokeWidth={2.2} aria-hidden="true" />
              </span>
            </button>
          ) : null}
        />
        <h1 className="mt-3 text-balance text-[23px] font-bold leading-tight tracking-[-0.01em]" style={{ color: 'var(--navy)' }}>
          {circle.name}
          {isPrivateCircle && <Lock className="ml-2 inline size-5 align-[-2px]" strokeWidth={2.4} style={{ color: '#5F6572' }} aria-label="Private circle" />}
        </h1>
        {circle.description && <p className="mt-2 max-w-[320px] text-[13.5px] leading-[1.45]" style={{ color: '#5F6572' }}>{circle.description}</p>}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {isOfficial && (
            <span className="flex items-center gap-1 rounded-full px-3 py-1 text-[12.5px] font-extrabold text-white" style={{ background: 'var(--navy)' }}>
              <CircleMark size={12} />
              Run by CirclePact
            </span>
          )}
          {!showsWeek && (
            <>
              <span className="rounded-full px-3 py-1 text-[12.5px] font-extrabold" style={showedUpCount ? { background: '#E9EEF8', color: 'var(--pacts-ink)' } : { background: '#E9EEF8', color: '#243B70', boxShadow: 'inset 0 0 0 0.75px #C9D3EA' }}>
                {showedUpCount ? `${showedUpCount} of ${memberCount} showed up this week` : 'Quiet this week'}
              </span>
              <span className="rounded-full px-3 py-1 text-[12.5px] font-bold" style={{ background: '#FFFFFF', border: '0.5px solid #CDD1D8', color: '#20232B' }}>
                {memberCount} {memberCount === 1 ? 'member' : 'members'}
              </span>
            </>
          )}
          <span className="rounded-full px-3 py-1 text-[12.5px] font-bold" style={{ background: '#FFFFFF', border: '0.5px solid #CDD1D8', color: '#20232B' }}>
            {privacyLabel}
          </span>
        </div>
        {startedLabel && (
          <p className="mt-2 text-[12.5px]" style={{ color: '#5F6572' }}>
            {isOwner ? `Started by you · ${startedLabel}` : `Started ${startedLabel}`}
            {!isOwner && (circle as any).owner_username && <> by <ProfileLink username={(circle as any).owner_username} className="font-semibold text-[var(--navy)]">@{(circle as any).owner_username}</ProfileLink></>}
          </p>
        )}
      </div>

      <div className="mx-4 mt-5 flex gap-2.5">
        {!isMember && invite ? (
          <CircleInviteTicket
            className="w-full"
            inviterName={invite.invited_by?.full_name || (invite.invited_by?.username ? `@${invite.invited_by.username}` : 'Someone')}
            inviterUsername={invite.invited_by?.username}
            inviterAvatarUrl={invite.invited_by?.avatar_url}
            inviterOnFire={invite.invited_by?.on_fire}
            message={invite.message}
            note={isPrivateCircle ? "No need to ask: you're let straight in." : null}
            busy={answering}
            onAccept={() => void answerInvite(true)}
            onDecline={() => void answerInvite(false)}
          />
        ) : !isMember ? (
          requested ? (
            <div className="flex h-[52px] w-full items-center justify-center rounded-full border border-[var(--line)] text-[13.5px] font-semibold text-[var(--muted)]">Requested · waiting for the owner</div>
          ) : (
            <button onClick={handleJoin} className="flex h-[52px] w-full items-center justify-center rounded-full bg-[var(--navy)] text-[14.5px] font-extrabold text-white transition hover:bg-[var(--navy-hover)]">{isPrivateCircle ? 'Ask to join' : 'Join circle'}</button>
          )
        ) : (
          <>
            {/* The one place to start a pact here. The first time it says so; after that it names the circle. */}
            <button onClick={() => router.push(`/pacts/create?circleId=${circleId}`)} className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--navy)] px-3 text-[13.5px] font-extrabold text-white max-[359px]:text-[12.5px]">
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              {pacts.length === 0 ? 'Start the first pact' : 'Start a pact in this circle'}
            </button>
            <button onClick={() => setInviteModal(true)} className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--navy)] px-4 text-[13.5px] font-extrabold text-[var(--navy)] max-[359px]:px-3 max-[359px]:text-[12.5px]">
              <UserPlus className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              Invite
            </button>
          </>
        )}
      </div>

      {/* Who showed up this week, and one button to nudge the rest, right under the circle. */}
      {showsWeek && (
        <CircleWeekCard
          className="mx-4 mt-5"
          circleId={circleId}
          circleName={circle.name}
          showedUp={showedUp}
          notYet={notYet}
          onNudgeAll={() => void nudgeAll()}
          onInvite={() => setInviteModal(true)}
          {...memberActions}
        />
      )}

      <div className="mx-4 mt-8">
        <h2 className="px-1 text-[19px] font-extrabold tracking-[-0.015em]">{livePacts.length ? `Live pacts · ${livePacts.length}` : 'Pacts'}</h2>
        <div className="mt-3 flex flex-col gap-3.5">
          {!isMember && (isPrivateCircle || pacts.length === 0) ? (
            <p className="px-1 text-[13px] text-[var(--muted)]">{invite ? 'Accept the invite to see its pacts.' : isPrivateCircle ? 'Members only. Ask to join to see its pacts.' : 'Join this circle to see its pacts.'}</p>
          ) : (
            <>
              {livePacts.length === 0 && (
                <p className="px-1 text-[13px] leading-snug text-[var(--muted)]">{pacts.length === 0 ? 'No pacts yet. A pact is one thing, a set number of days and a photo each time.' : 'Nothing live right now.'}</p>
              )}
              {livePacts.map(pactCard)}
              {endedPacts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowEnded((open) => !open)}
                  aria-expanded={showEnded}
                  className="flex min-h-11 items-center justify-between rounded-full px-1 text-[13.5px] font-extrabold text-[var(--ink)]"
                >
                  Ended · {endedPacts.length}
                  <span className="text-[12.5px] font-bold text-[var(--navy)]">{showEnded ? 'Hide' : 'Show'}</span>
                </button>
              )}
              {showEnded && endedPacts.map(pactCard)}
            </>
          )}
        </div>
      </div>

      {/* A small circle has its ranks in the week card above. */}
      {isMember && isBig && <CircleBoard circleId={circleId} />}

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
              <label className="text-[13px] font-bold">
                Name
                <input value={draftName} onChange={(e) => setDraftName(e.target.value.slice(0, 120))} className="mt-1.5 h-12 w-full rounded-[14px] border border-[var(--seat-border)] bg-white px-3.5 text-[14.5px] font-semibold outline-none focus:border-[var(--navy)]" />
              </label>
              <label className="text-[13px] font-bold">
                What it&apos;s for
                <input value={draftDescription} onChange={(e) => setDraftDescription(e.target.value.slice(0, 280))} placeholder="One line people see first" className="mt-1.5 h-12 w-full rounded-[14px] border border-[var(--seat-border)] bg-white px-3.5 text-[14.5px] font-normal outline-none focus:border-[var(--navy)]" />
              </label>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onClick={() => setEditing(false)} className="h-12 rounded-full border border-[var(--edge-btn)] text-[13.5px] font-bold">Cancel</button>
                <button type="button" onClick={() => void saveDetails()} disabled={savingDetails || !draftName.trim()} className="h-12 rounded-full bg-[var(--navy)] text-[13.5px] font-extrabold text-white disabled:opacity-60">{savingDetails ? 'Saving…' : 'Save'}</button>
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
        <div className="mt-10 text-center"><button onClick={() => setLeaveModal(true)} className="h-11 px-4 text-[13px] text-[var(--muted)]">Leave circle</button></div>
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
        start={postStart}
        textAudience={textAudience(capturePact)}
        pactTitle={capturePact.title}
        notePrompt={dayNotePromptFor(capturePact)} metricUnit={metricUnit(capturePact?.title)} starts={startsWhen(capturePact)}
        canJoin={Boolean(capturePact.can_join)}
        onJoin={() => joinPactForCapture(capturePact)}
      />
    )}
    {isOwner && <CirclePhotoScreen kind={photoOpen} onClose={() => setPhotoOpen(null)} circle={circle} onChange={showPictures} />}
    {circle && inviteModal && <CircleInviteSheet circle={circle as any} onClose={() => setInviteModal(false)} memberIds={members.map((m: any) => Number(m.user_id))} canInvite={isMember} />}<ConfirmModal isOpen={leaveModal} onClose={() => setLeaveModal(false)} onConfirm={handleLeave} title="Leave circle?" description={`You'll lose access to ${circle.name}'s pacts until you rejoin.`} confirmLabel="Leave circle" destructive loading={leaving} /></main>
}
