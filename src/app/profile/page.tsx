'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, Pencil, Settings, Share } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useProfilePacts } from '@/hooks/useFeedQueries';
import { useMyDares } from '@/hooks/useDareQueries';
import { useCircles } from '@/hooks/useCircles';
import { useMyMomentsToday } from '@/hooks/useMyMomentsToday';
import { useFollowers, useFollowing } from '@/hooks/useFollows';
import { useSmartBack } from '@/hooks/useSmartBack';
import StoryViewer from '@/components/stories/StoryViewer';
import { DaresTab } from '@/components/ProfileTabs';
import CpScoreCard from '@/components/profile/CpScoreCard';
import { ProfileEmpty } from '@/components/profile/ProfilePactCard';
import { MomentsGrid, PrivatePills, ProfilePactList, SectionTabs, TipsAction } from '@/components/profile/ProfileSections';
import ProfileHeader, { profileAction, profileActionRow, profileButton } from '@/components/profile/ProfileHeader';
import JourneysTab from '@/components/profile/JourneysTab';
import PeopleSheet from '@/components/profile/PeopleSheet';
import { circleInitials } from '@/lib/circleInitials';
import { shareUrl } from '@/lib/siteUrl';

const INK = '#20232B';
const MUTED = '#5F6572';

type Tab = 'moments' | 'pacts' | 'journeys' | 'circles' | 'dares';

// useSearchParams() must sit under its own Suspense boundary or `next build`
// fails to prerender this page. It is only used for the ?tab=dares deep link.
export default function Profile() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  );
}

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isInitialized } = useRequireAuth();
  const smartBack = useSmartBack('/feed');
  const [tab, setTab] = useState<Tab>('moments');
  const [peopleSheet, setPeopleSheet] = useState<'followers' | 'following' | null>(null);
  const [viewingMoment, setViewingMoment] = useState(false);

  useEffect(() => {
    const wanted = searchParams.get('tab');
    if (wanted === 'dares' || wanted === 'journeys' || wanted === 'pacts' || wanted === 'circles') setTab(wanted);
  }, [searchParams]);

  const userId = user?.id;
  const profilePactsQuery = useProfilePacts(userId || 0);
  const myDaresQuery = useMyDares({ enabled: isInitialized && !!user });
  const myDares = (myDaresQuery.data?.pages || []).flatMap((page: any) => page.data || []) as any[];
  const followers = (useFollowers(userId || 0).data?.data || []) as any[];
  const following = (useFollowing(userId || 0).data?.data || []) as any[];
  const myCircles = (useCircles().data || []) as any[];
  const { myStories, postedToday } = useMyMomentsToday(myCircles, user?.id);

  // Pacts you started and joined, the one you last posted in first, even someone
  // else's (the backend orders them: app/services/profile_pacts.py).
  const allPacts = useMemo(() => (profilePactsQuery.data?.data || []) as any[], [profilePactsQuery.data]);
  // Same rule as the feed and the Pacts tab: live means active and not past its last day.
  const todayKey = new Date().toLocaleDateString('en-CA');
  const isLive = (p: any) => p.status === 'active' && (!p.end_date || String(p.end_date).slice(0, 10) > todayKey);
  const activePacts = allPacts.filter(isLive);
  const finishedPacts = allPacts.filter((p: any) => !isLive(p));

  if (!isInitialized) {
    return <main id="main" className="min-h-screen" style={{ background: 'var(--paper)' }} />;
  }
  if (!user) return null;

  const name = user.full_name || user.username || 'You';

  const shareProfile = async () => {
    // The public page: readable without an account, with a link preview of your numbers.
    const url = shareUrl(`/u/${encodeURIComponent(user.username)}`);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${name} on CirclePact`, url });
        return;
      }
    } catch {
      // Dismissed or unavailable; fall back to copying.
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Profile link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  return (
    <main id="main" className="min-h-screen pb-36" style={{ background: 'var(--paper)', color: INK }}>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 px-2" style={{ background: 'rgba(255,255,255,0.94)', backdropFilter: 'blur(12px)' }}>
        <button type="button" onClick={smartBack} aria-label="Go back" className="flex size-11 items-center justify-center rounded-full" style={{ color: INK }}>
          <ChevronLeft className="size-6" />
        </button>
        <div className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-[-0.005em]" style={{ color: INK }}>{user.username}</div>
        <button type="button" onClick={() => router.push('/profile/edit')} aria-label="Settings" className="flex size-11 items-center justify-center rounded-full" style={{ color: INK }}>
          <Settings className="size-[22px]" />
        </button>
      </header>

      <div className="mx-auto max-w-md">
        <ProfileHeader
          isOwn
          name={name}
          username={user.username}
          avatarUrl={user.avatar_url}
          onFire={user.on_fire}
          bio={user.bio}
          followers={followers.length}
          following={following.length}
          activeCount={activePacts.length}
          score={<CpScoreCard userId={user.id} username={user.username} isOwn />}
          hasMoment={postedToday}
          onViewMoment={() => setViewingMoment(true)}
          onFollowersClick={() => setPeopleSheet('followers')}
          onFollowingClick={() => setPeopleSheet('following')}
          onActiveClick={() => router.push('/pacts?filter=Active')}
          actions={
            // The same three pills as on anyone else's profile.
            <div className={profileActionRow}>
              <Link href="/profile/edit" aria-label="Edit profile" className={profileAction} style={profileButton.primary}>
                <Pencil strokeWidth={2.3} aria-hidden="true" />
                Edit
              </Link>
              <button type="button" onClick={() => void shareProfile()} aria-label="Share profile" className={profileAction} style={profileButton.yellow}>
                <Share strokeWidth={2.3} aria-hidden="true" />
                Share
              </button>
              <TipsAction />
            </div>
          }
          footer={<PrivatePills />}
        />

        <SectionTabs
          active={tab}
          onChange={(id) => setTab(id as Tab)}
          tabs={[
            { id: 'moments', label: 'Moments' },
            { id: 'pacts', label: 'Pacts' },
            { id: 'journeys', label: 'Journeys' },
            { id: 'circles', label: 'Circles' },
            ...(myDares.length > 0 ? [{ id: 'dares', label: 'Dares' }] : []),
          ]}
        />

        {tab === 'moments' && <MomentsGrid userId={Number(user.id)} emptyText="Your moments from every pact show here, newest first." />}
        {tab === 'pacts' &&
          (profilePactsQuery.isLoading ? (
            <div className="flex flex-col gap-3 px-4 pt-4" aria-busy="true">
              {[0, 1, 2].map((i) => <span key={i} className="pact-shimmer block h-[52px] rounded-[12px]" />)}
            </div>
          ) : (
            <ProfilePactList
              active={activePacts}
              ended={finishedPacts}
              ownerId={Number(user.id)}
              emptyActive={
                <ProfileEmpty
                  title="Nothing live right now"
                  text="Start a pact and shoot Day 1. It shows up here."
                  action={
                    <button type="button" onClick={() => router.push('/pacts/create')} className="h-11 rounded-full px-5 text-[13px] font-extrabold" style={profileButton.primary}>
                      Start a pact
                    </button>
                  }
                />
              }
              emptyEnded={<ProfileEmpty title="Nothing finished yet" text="Pacts you finish stay here." />}
            />
          ))}

        <div className={tab === 'journeys' || tab === 'circles' || tab === 'dares' ? 'px-4 pt-4' : 'hidden'}>
          {tab === 'journeys' && user.username && <JourneysTab username={user.username} />}
          {tab === 'dares' && <DaresTab dares={myDares} />}
          {tab === 'circles' &&
            (myCircles.length === 0 ? (
              <ProfileEmpty
                title="Not in any circles yet"
                text="Join one to start keeping each other honest."
                action={
                  <button type="button" onClick={() => router.push('/circles')} className="h-11 rounded-full px-5 text-[13px] font-extrabold" style={profileButton.primary}>
                    Browse circles
                  </button>
                }
              />
            ) : (
              <div className="flex flex-col gap-2.5">
                {myCircles.map((circle: any) => (
                  <button
                    key={circle.id}
                    type="button"
                    onClick={() => router.push(`/circles/${circle.id}`)}
                    className="flex items-center gap-3 rounded-[22px] p-3.5 text-left"
                    style={{ background: '#FFFFFF', border: '0.5px solid #CDD1D8' }}
                  >
                    <span className="relative flex size-11 items-center justify-center overflow-hidden rounded-full text-xl" style={{ background: 'var(--card-muted)' }}>
                      {circle.photo_url ? <Image src={circle.photo_url} alt="" fill sizes="44px" className="object-cover" /> : circle.icon_emoji || circleInitials(circle.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold" style={{ color: INK }}>{circle.name}</span>
                      <span className="block text-[12.5px]" style={{ color: MUTED }}>{circle.member_count ?? 0} members</span>
                    </span>
                  </button>
                ))}
              </div>
            ))}
        </div>
      </div>

      <StoryViewer open={viewingMoment} onClose={() => setViewingMoment(false)} groups={[{ stories: myStories }]} />
      <PeopleSheet open={peopleSheet === 'followers'} title="Followers" people={followers} emptyText="No followers yet." onClose={() => setPeopleSheet(null)} />
      <PeopleSheet open={peopleSheet === 'following'} title="Following" people={following} emptyText="You're not following anyone yet." onClose={() => setPeopleSheet(null)} />
    </main>
  );
}
