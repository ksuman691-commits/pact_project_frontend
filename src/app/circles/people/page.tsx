'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import DetailPageHeader from '@/components/DetailPageHeader';
import Avatar from '@/components/Avatar'
import ProfileLink from '@/components/ProfileLink'
import EmptyTicket from '@/components/ui/EmptyTicket';
import Panel from '@/components/ui/Panel';
import LogoSpinner from '@/components/LogoSpinner';
import { useCircles } from '@/hooks/useCircles';
import { circleJoinRequestService } from '@/services/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';

/**
 * "People" behind the Circles landing page stat — everyone the viewer
 * shares a circle with, deduped across circles. There's no dedicated
 * cross-circle people endpoint, so this fans out one members request per
 * circle the viewer belongs to (same request CircleCard already makes per
 * circle card) and merges the results client-side.
 */
export default function CirclesPeoplePage() {
  const { user } = useAuthStore();
  const circlesQuery = useCircles();
  const circles = (circlesQuery.data || []) as any[];

  const memberQueries = useQueries({
    queries: circles.map((circle) => ({
      queryKey: queryKeys.circles.members(circle.id),
      queryFn: async () => {
        const response = await circleJoinRequestService.listMembers(circle.id);
        return response.data;
      },
      enabled: !!circle.id,
      staleTime: 1000 * 60 * 5,
    })),
  });

  const isLoading = circlesQuery.isLoading || (circles.length > 0 && memberQueries.some((q) => q.isLoading));

  const people = useMemo(() => {
    const byUserId = new Map<number, { user_id: number; username?: string; full_name?: string; avatar_url?: string; on_fire?: boolean | null; circles: string[] }>();
    circles.forEach((circle, index) => {
      const members = (memberQueries[index]?.data || []) as any[];
      members.forEach((member) => {
        if (member.user_id === user?.id) return; // exclude yourself
        const existing = byUserId.get(member.user_id);
        if (existing) {
          existing.circles.push(circle.name);
        } else {
          byUserId.set(member.user_id, {
            user_id: member.user_id,
            username: member.username,
            full_name: member.full_name,
            avatar_url: member.avatar_url,
            on_fire: member.on_fire,
            circles: [circle.name],
          });
        }
      });
    });
    return Array.from(byUserId.values()).sort((a, b) =>
      (a.full_name || a.username || '').localeCompare(b.full_name || b.username || ''),
    );
  }, [circles, memberQueries, user?.id]);

  return (
    <main id="main" className="min-h-screen bg-[var(--pact-bg)] pb-28 text-[var(--pact-text)]">
      <DetailPageHeader title="People" backHref="/circles" maxWidthClassName="max-w-2xl" />
      <div className="mx-auto max-w-2xl px-4 pb-10 pt-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <LogoSpinner size={28} color="var(--navy)" />
          </div>
        ) : people.length === 0 ? (
          <EmptyTicket tone="circle" title="No one else yet" body="People you share a circle with show up here. Open a circle and invite someone.">
            <Link href="/circles" className="flex h-12 items-center rounded-full bg-[var(--navy)] px-6 text-[13.5px] font-extrabold text-white">See your circles</Link>
          </EmptyTicket>
        ) : (
          <Panel title="In your circles" aside={<span className="shrink-0 text-[13px] font-bold tabular-nums">{people.length} {people.length === 1 ? 'person' : 'people'}</span>}>
            {people.map((person) => (
              <div key={person.user_id} className="flex min-h-[68px] items-center gap-3 px-4 py-2.5">
                <ProfileLink username={person.username} className="flex min-w-0 flex-1 items-center gap-3 text-[var(--ink)]">
                  <Avatar name={person.full_name || person.username} avatarUrl={person.avatar_url} onFire={person.on_fire} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-bold">{person.full_name || person.username}</span>
                    <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[var(--muted)]">{person.circles.join(', ')}</span>
                  </span>
                </ProfileLink>
              </div>
            ))}
          </Panel>
        )}
      </div>
    </main>
  );
}
