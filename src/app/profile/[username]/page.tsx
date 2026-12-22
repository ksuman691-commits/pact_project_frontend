'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { Ban, Bell, ChevronLeft, IndianRupee, MoreHorizontal, Plus, UserPlus, Zap } from 'lucide-react';
import Link from 'next/link';
import CreateDareModal from '@/components/CreateDareModal';
import { usePaused } from '@/lib/appStatus';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import AddToCircleSheet from '@/components/AddToCircleSheet';
import { CpScoreLine } from '@/components/profile/CpScoreCard';
import ProfilePhoto from '@/components/profile/ProfilePhoto';
import { SettingsButton, SettingsSwitch } from '@/components/profile/SettingsGroup';
import Sheet, { SheetGroup } from '@/components/ui/Sheet';
import { ProfileEmpty } from '@/components/profile/ProfilePactCard';
import { MomentsGrid, ProfilePactList, SectionTabs } from '@/components/profile/ProfileSections';
import FollowersOnlyTeaser from '@/components/profile/FollowersOnlyTeaser';
import ProfileHeader, { profileButton } from '@/components/profile/ProfileHeader';
import PeopleSheet from '@/components/profile/PeopleSheet';
import TipSheet from '@/components/tips/TipSheet';
import { useAuthStore } from '@/store/auth';
import { blockService, followService, userService } from '@/services/api';
import ConfirmModal from '@/components/ConfirmModal';
import { closeThenNavigate } from '@/hooks/useBackToClose';
import {
  useAcceptFollow,
  useFollowers,
  useFollowing,
  useFollowState,
  useRejectFollow,
  useRemoveFollow,
  useRequestFollow,
} from '@/hooks/useFollows';
import { useUserByUsername, useUserRelationship, useUserCircles } from '@/hooks/useUserQueries';
import { useSmartBack } from '@/hooks/useSmartBack';
import { useSupporters, useUserTipInfo } from '@/hooks/useTips';
import { circleInitials } from '@/lib/circleInitials';

const INK = '#17181D';
const MUTED = '#5A5C63';

const ACTION = 'flex h-11 items-center justify-center gap-1.5 rounded-full text-[15px] font-bold transition active:scale-[0.98] disabled:opacity-60';

type Tab = 'moments' | 'pacts' | 'circles';

export default function PublicProfilePage() {
  const router = useRouter();
  const goBack = useSmartBack('/feed');
  const params = useParams();
  const username = params.username as string;
  const { user: currentUser } = useAuthStore();

  const isOwnProfile =
    typeof currentUser?.username === 'string' && currentUser.username.trim().toLowerCase() === username.trim().toLowerCase();

  // Your own profile lives at /profile, with the editing controls.
  useEffect(() => {
    if (isOwnProfile) router.replace('/profile');
  }, [isOwnProfile, router]);

  const [tab, setTab] = useState<Tab>('moments');
  const [peopleSheet, setPeopleSheet] = useState<'followers' | 'following' | null>(null);
  const [showAddToCircle, setShowAddToCircle] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false)
  const [confirmUnfollow, setConfirmUnfollow] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [tipOpen, setTipOpen] = useState(false)
  const [daring, setDaring] = useState(false);
  const daresPaused = usePaused('dares');

  const userByUsernameQuery = useUserByUsername(username);
  const profileUser = userByUsernameQuery.data?.data;
  const profileUserId = profileUser?.id;

  const relationshipQuery = useUserRelationship(profileUserId || 0);
  const relationship = relationshipQuery.data?.data;
  const sharedCircleIds: number[] = relationship?.shared_circle_ids ?? relationship?.sharedCircleIds ?? [];
  const profileCirclesQuery = useUserCircles(profileUserId || 0);
  const profileCircles = (profileCirclesQuery.data?.data ?? []) as any[];
  const sharedCircles = profileCircles.filter((circle: any) => sharedCircleIds.includes(Number(circle.id)));

  const profilePactsQuery = useQuery({
    queryKey: ['profile-user-pacts', profileUserId],
    queryFn: () => userService.getPacts(profileUserId as number),
    enabled: typeof profileUserId === 'number' && profileUserId > 0,
    staleTime: 1000 * 60,
  });
  const pacts = useMemo(() => (profilePactsQuery.data?.data || []) as any[], [profilePactsQuery.data]);
  // What following unlocks: running followers-only pacts (count and kinds only).
  const lockedQuery = useQuery({
    queryKey: ['profile-followers-only', profileUserId],
    queryFn: () => userService.getFollowersOnly(profileUserId as number),
    enabled: typeof profileUserId === 'number' && profileUserId > 0,
    staleTime: 1000 * 60,
  });
  const locked = lockedQuery.data?.data;
  // Live means active and not past its last day; everything else is done.
  const activePacts = useMemo(() => {
    const today = new Date().toLocaleDateString('en-CA');
    return pacts.filter((p) => p.status === 'active' && (!p.end_date || String(p.end_date).slice(0, 10) > today));
  }, [pacts]);
  const completedPacts = useMemo(() => pacts.filter((p) => !activePacts.includes(p) && p.status !== 'cancelled'), [pacts, activePacts]);

  const tipInfo = useUserTipInfo(profileUserId).data;
  const supportersQuery = useSupporters(profileUserId);
  const supporters = supportersQuery.data;
  const followersQuery = useFollowers(profileUserId);
  const followingQuery = useFollowing(profileUserId);
  const followers = (followersQuery.data?.data || []) as any[];
  const following = (followingQuery.data?.data || []) as any[];
  const followStateQuery = useFollowState(profileUserId);
  const requestFollow = useRequestFollow(profileUserId);
  const acceptFollow = useAcceptFollow(profileUserId);
  const rejectFollow = useRejectFollow(profileUserId);
  const removeFollow = useRemoveFollow(profileUserId);

  const followState = followStateQuery.data?.data;
  const outgoingStatus = followState?.outgoing_status || null;
  const outgoingFollowId = followState?.outgoing_follow_id || null;
  const incomingStatus = followState?.incoming_status || null;
  const incomingFollowId = followState?.incoming_follow_id || null;
  const announcementsMuted = Boolean((followState as any)?.announcements_muted);
  const toggleAnnouncements = async () => {
    try {
      await followService.setAnnouncements(Number(profileUserId), !announcementsMuted);
      await followStateQuery.refetch();
      toast.success(announcementsMuted ? `You'll hear when ${firstName} starts a circle` : `Muted ${firstName}'s new circles`);
    } catch {
      toast.error('Could not change that');
    }
  };
  const isBusy = requestFollow.isPending || acceptFollow.isPending || rejectFollow.isPending || removeFollow.isPending;

  // When a follow is accepted (or ends), the locked pacts open (or close): load both again.
  const refetchPacts = profilePactsQuery.refetch;
  const refetchLocked = lockedQuery.refetch;
  useEffect(() => {
    if (!profileUserId) return;
    void refetchPacts();
    void refetchLocked();
  }, [outgoingStatus, profileUserId, refetchPacts, refetchLocked]);

  const handleFollow = async () => {
    if (typeof profileUserId !== 'number') return;
    if (incomingStatus === 'pending' && incomingFollowId) {
      await acceptFollow.mutateAsync(incomingFollowId);
      return;
    }
    if ((outgoingStatus === 'accepted' || outgoingStatus === 'pending') && outgoingFollowId) {
      await removeFollow.mutateAsync(outgoingFollowId);
      return;
    }
    await requestFollow.mutateAsync(profileUserId);
  };

  if (userByUsernameQuery.isLoading || isOwnProfile) {
    return (
      <main className="min-h-screen px-4 pt-16" style={{ background: 'var(--paper)' }}>
        <div className="flex items-center gap-4">
          <div className="pact-shimmer size-[84px] rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="pact-shimmer h-6 w-40 rounded-full" />
            <div className="pact-shimmer h-4 w-28 rounded-full" />
          </div>
        </div>
      </main>
    );
  }

  if (!profileUser) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center text-[15px]" style={{ background: 'var(--paper)', color: MUTED }}>
        We couldn&apos;t find that profile.
      </main>
    );
  }

  const name = profileUser.full_name || profileUser.username;
  const firstName = name.split(' ')[0];
  const followLabel =
    incomingStatus === 'pending' ? 'Accept' : outgoingStatus === 'accepted' ? 'Following' : outgoingStatus === 'pending' ? 'Requested' : 'Follow';
  const followStyle = followLabel === 'Following' || followLabel === 'Requested' ? profileButton.soft : profileButton.primary;
  const lockedCount = locked && !locked.unlocked ? locked.hidden : 0;
  const teaser =
    lockedCount > 0 ? (
      <FollowersOnlyTeaser
        count={lockedCount}
        categories={locked?.categories ?? []}
        firstName={firstName}
        requested={outgoingStatus === 'pending'}
        busy={isBusy}
        onFollow={() => void requestFollow.mutateAsync(profileUser.id)}
      />
    ) : null;

  return (
    <main className="min-h-screen pb-28" style={{ background: 'var(--paper)', color: INK }}>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 px-2" style={{ background: 'rgba(244,239,228,0.94)', backdropFilter: 'blur(12px)' }}>
        <button type="button" onClick={goBack} aria-label="Go back" className="flex size-11 items-center justify-center rounded-full" style={{ color: INK }}>
          <ChevronLeft className="size-6" />
        </button>
        <div className="min-w-0 flex-1 truncate text-[17px] font-extrabold tracking-[-0.01em]" style={{ color: INK }}>{profileUser.username}</div>
        <button type="button" onClick={() => setMenuOpen(true)} aria-label={`More about ${firstName}`} className="flex size-11 items-center justify-center rounded-full" style={{ color: INK }}>
          <MoreHorizontal className="size-[22px]" />
        </button>
      </header>

      <div className="mx-auto max-w-md">
        <ProfileHeader
          name={name}
          username={profileUser.username}
          avatarUrl={profileUser.avatar_url}
          bio={profileUser.bio}
          followers={followers.length}
          following={following.length}
          activeCount={activePacts.length}
          score={
            <CpScoreLine
              userId={profileUser.id}
              username={profileUser.username}
              after={
                sharedCircles.length > 0 ? (
                  <>
                    both in{' '}
                    <Link href={`/circles/${sharedCircles[0].id}`} className="relative font-bold text-[var(--ink)] after:absolute after:-inset-x-1 after:-inset-y-3">{String(sharedCircles[0].name || '')}</Link>
                    {sharedCircles.length > 1 ? ` and ${sharedCircles.length - 1} more` : ''}
                  </>
                ) : null
              }
            />
          }
          onFollowersClick={() => setPeopleSheet('followers')}
          onFollowingClick={() => setPeopleSheet('following')}
          onActiveClick={() => {
            setTab('pacts')
            // Bring the tabs up so their live pacts are on screen, not below the fold.
            window.requestAnimationFrame(() => document.getElementById('profile-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
          }}
          actions={
            // Three equal actions: follow them, or do something together. The rest is under the dots.
            <div className="grid w-full gap-2" style={{ gridTemplateColumns: daresPaused ? '1fr 1fr' : '1.15fr 1fr 1fr' }}>
              <button type="button" onClick={() => (outgoingStatus === 'accepted' && incomingStatus !== 'pending' ? setConfirmUnfollow(true) : void handleFollow())} disabled={isBusy} className={ACTION} style={followStyle}>
                {followLabel}
              </button>
              <Link href={`/pacts/create?participantId=${profileUser.id}`} aria-label={`Start a pact with ${firstName}`} className={ACTION} style={followLabel === 'Following' || followLabel === 'Requested' ? profileButton.primary : profileButton.outline}>
                <Plus className="size-[17px]" strokeWidth={2.6} aria-hidden="true" />
                Pact
              </Link>
              {!daresPaused && (
                <button type="button" onClick={() => setDaring(true)} aria-label={`Dare ${firstName}`} className={ACTION} style={{ background: 'var(--dare)', color: INK }}>
                  <Zap className="size-[17px]" strokeWidth={0} fill="currentColor" aria-hidden="true" />
                  Dare
                </button>
              )}
            </div>
          }
          footer={
            <>
              {incomingStatus === 'pending' && incomingFollowId && (
                <button type="button" onClick={() => rejectFollow.mutate(incomingFollowId)} disabled={isBusy} className="h-10 rounded-full text-[14px] font-bold" style={profileButton.quiet}>
                  Decline follow request
                </button>
              )}
              {supporters && supporters.count > 0 && (
                <div className="flex items-center gap-2.5 px-1">
                  <span className="flex shrink-0">
                    {supporters.supporters.slice(0, 3).map((person, index) => (
                      <span key={person.id} className="flex size-6 items-center justify-center overflow-hidden rounded-full text-[10px] font-extrabold" style={{ background: INK, color: '#FFFFFF', border: '2px solid var(--card)', marginLeft: index ? -8 : 0 }}>
                        {person.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={person.avatar_url} alt="" className="size-full object-cover" />
                        ) : (
                          (person.full_name || person.username).charAt(0).toUpperCase()
                        )}
                      </span>
                    ))}
                  </span>
                  <span className="text-[13px] leading-snug" style={{ color: MUTED }}>
                    <span className="font-extrabold" style={{ color: INK }}>Tipped by {supporters.count} {supporters.count === 1 ? 'person' : 'people'}</span> · confirmed by {firstName}
                  </span>
                </div>
              )}
            </>
          }
        />

        <div id="profile-tabs" className="scroll-mt-14" />
        <SectionTabs
          active={tab}
          onChange={(id) => setTab(id as Tab)}
          tabs={[
            { id: 'moments', label: 'Moments' },
            { id: 'pacts', label: 'Pacts' },
            { id: 'circles', label: 'Circles' },
          ]}
        />

        {tab === 'moments' && (
          <>
            {teaser && <div className="px-4 pt-3">{teaser}</div>}
            <MomentsGrid userId={Number(profileUser.id)} emptyText={`Moments ${firstName} posts that you can see show here.`} />
          </>
        )}
        {tab === 'pacts' &&
          (profilePactsQuery.isLoading ? (
            <div className="flex flex-col gap-3 px-4 pt-4" aria-busy="true">
              {[0, 1, 2].map((i) => <span key={i} className="pact-shimmer block h-[52px] rounded-[12px]" />)}
            </div>
          ) : (
            <ProfilePactList
              active={activePacts}
              ended={completedPacts}
              ownerId={Number(profileUser.id)}
              before={teaser ? <div className="pt-2">{teaser}</div> : null}
              emptyActive={teaser ? null : <ProfileEmpty title="Nothing live right now" text={`When ${firstName} starts a pact you can see, it shows here.`} />}
              emptyEnded={<ProfileEmpty title="Nothing finished yet" text={`Pacts ${firstName} finishes show here.`} />}
            />
          ))}
        {tab === 'circles' && (
          <div className="flex flex-col gap-3.5 px-4 pt-4">
            {profileCircles.length === 0 ? (
              <ProfileEmpty title="No circles to show" text={`${firstName} isn't in any circles you can see yet.`} />
            ) : (
              profileCircles.map((circle: any) => (
                <button
                  key={circle.id}
                  type="button"
                  onClick={() => router.push(`/circles/${circle.id}`)}
                  className="flex items-center gap-3 rounded-[22px] p-3.5 text-left"
                  style={{ background: '#FBF8F1', border: '1px solid #DCD3C1' }}
                >
                  <span className="relative flex size-11 items-center justify-center overflow-hidden rounded-full text-xl" style={{ background: 'var(--card-muted)' }}>
                    {circle.photo_url ? <Image src={circle.photo_url} alt="" fill sizes="44px" className="object-cover" /> : circle.icon_emoji || circleInitials(circle.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold" style={{ color: INK }}>{circle.name}</span>
                    <span className="block text-[13px]" style={{ color: MUTED }}>
                      {circle.member_count ?? 0} members{sharedCircleIds.includes(Number(circle.id)) ? ' · you’re in it' : ''}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <PeopleSheet open={peopleSheet === 'followers'} title="Followers" people={followers} emptyText={`No one follows ${firstName} yet.`} onClose={() => setPeopleSheet(null)} />
      <CreateDareModal isOpen={daring} onClose={() => setDaring(false)} recipientId={profileUser.id} />
      <PeopleSheet open={peopleSheet === 'following'} title="Following" people={following} emptyText={`${firstName} isn't following anyone yet.`} onClose={() => setPeopleSheet(null)} />
      <ConfirmModal
        isOpen={confirmBlock}
        onClose={() => setConfirmBlock(false)}
        onConfirm={async () => {
          try {
            await blockService.block(Number(profileUser.id))
            toast.success(`${firstName} is blocked`)
            closeThenNavigate(() => setConfirmBlock(false), () => router.push('/feed'))
          } catch {
            toast.error("Couldn't block. Try again.")
          }
        }}
        title={`Block ${firstName}?`}
        description={`You won't see each other anywhere on CirclePact, and you stop following each other. ${firstName} isn't told. You can unblock in Edit profile.`}
        confirmLabel="Block"
        destructive
      />
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label={`More about ${firstName}`}>
        <div className="flex items-center gap-3 px-1">
          <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-[15px] font-extrabold text-white" style={{ background: '#8C6F63' }}>
            <ProfilePhoto name={name} url={profileUser.avatar_url} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-extrabold leading-snug tracking-[-0.01em]">{name}</span>
            <span className="block truncate text-[13.5px] text-[var(--muted)]">@{profileUser.username}</span>
          </span>
        </div>
        <SheetGroup>
          {tipInfo && <SettingsButton icon={<IndianRupee />} title="Send a tip" arrow onClick={() => { setMenuOpen(false); setTipOpen(true); }} />}
          <SettingsButton icon={<UserPlus />} title="Add to a circle" arrow onClick={() => { setMenuOpen(false); setShowAddToCircle(true); }} />
          {outgoingStatus === 'accepted' && (
            <SettingsSwitch icon={<Bell />} title="Tell me about new circles" on={!announcementsMuted} onToggle={() => void toggleAnnouncements()} />
          )}
        </SheetGroup>
        <SheetGroup>
          <SettingsButton icon={<Ban />} title={`Block ${firstName}`} danger onClick={() => { setMenuOpen(false); setConfirmBlock(true); }} />
        </SheetGroup>
      </Sheet>
      {tipInfo && <TipSheet open={tipOpen} onClose={() => setTipOpen(false)} tip={tipInfo} creatorName={name} creatorAvatarUrl={profileUser.avatar_url} />}
      <ConfirmModal
        isOpen={confirmUnfollow}
        onClose={() => setConfirmUnfollow(false)}
        onConfirm={() => {
          setConfirmUnfollow(false);
          void handleFollow();
        }}
        title={`Unfollow ${firstName}?`}
        description="You won't see their followers-only pacts any more."
        confirmLabel="Unfollow"
        destructive
      />
      <AddToCircleSheet isOpen={showAddToCircle} onClose={() => setShowAddToCircle(false)} targetUserId={profileUser.id} targetName={name} />
    </main>
  );
}
