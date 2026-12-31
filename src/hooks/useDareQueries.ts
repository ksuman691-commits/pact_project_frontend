'use client';

import { isTransientError } from '@/lib/transient';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { dareService } from '@/services/api';
import { queryKeys } from '@/lib/queryKeys';

export function useDareFeed() {
  return useInfiniteQuery({
    queryKey: queryKeys.dares.feed(),
    queryFn: ({ pageParam = 0 }) => dareService.getFeed(pageParam * 20, 20),
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.pagination || { skip: 0, limit: 20, total: 0 };
      if (pagination.skip + pagination.limit < pagination.total) {
        return Math.floor(pagination.skip / 20) + 1;
      }
      return undefined;
    },
    initialPageParam: 0,
  });
}

/** Dares anyone on CirclePact can take right now (your own included). */
export function useOpenDares(options?: { enabled?: boolean }) {
  return useInfiniteQuery({
    queryKey: queryKeys.dares.open(),
    queryFn: ({ pageParam = 0 }) => dareService.getOpen(pageParam * 20, 20),
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.pagination || { skip: 0, limit: 20, total: 0 };
      return pagination.skip + pagination.limit < pagination.total ? Math.floor(pagination.skip / 20) + 1 : undefined;
    },
    initialPageParam: 0,
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

/** The same dares in Home's order: yours, then people you follow, then the rest, ending soonest first. */
export function useHomeOpenDares(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.dares.openHome(),
    queryFn: () => dareService.getOpen(0, 20, 'home'),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

export function useMyDares(options?: { enabled?: boolean }) {
  return useInfiniteQuery({
    queryKey: queryKeys.dares.mine(),
    queryFn: ({ pageParam = 0 }) => dareService.getMine(pageParam * 20, 20),
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.pagination || { skip: 0, limit: 20, total: 0 };
      if (pagination.skip + pagination.limit < pagination.total) {
        return Math.floor(pagination.skip / 20) + 1;
      }
      return undefined;
    },
    initialPageParam: 0,
    // Callers that mount unconditionally (e.g. BottomNav in the root
    // layout) must pass `enabled: false` until a session actually exists —
    // firing this while logged out 401s, which triggers the API client's
    // hard-redirect-to-login, which remounts the caller and fires again.
    enabled: options?.enabled ?? true,
    // Short, so coming back to the app shows a proof or an answer that came in meanwhile.
    staleTime: 30_000,
  });
}

// `options.enabled` lets callers gate the fetch on auth being ready (e.g.
// `isInitialized && !!user` from useRequireAuth), the same way useMyDares
// does for BottomNav/profile/the dares list. The dare detail page mounts
// unconditionally on direct navigation/hard reload before auth has finished
// rehydrating — without this gate the fetch could race initAuth's own
// token verify/refresh, get an unretried 401, and leave `dare` permanently
// undefined, which silently hides the Upload Proof button (it's driven by
// `dare.my_recipient_status`) even though the account is fully accepted.
export function useDareDetail(dareId: number | null | undefined, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: dareId ? queryKeys.dares.detail(dareId) : ['dares-detail-null'],
    queryFn: () => {
      if (!dareId) throw new Error('Dare ID is required');
      return dareService.getById(dareId);
    },
    enabled: !!dareId && (options?.enabled ?? true),
    // A dare changes under you (accepted, proof posted): opening it, or coming back to the
    // app, always asks again instead of showing what was cached minutes ago.
    staleTime: 0,
    refetchOnWindowFocus: 'always',
    // A dare you can't see answers 404; asking again won't change that. No answer at all: keep trying for about half a minute.
    retry: (count, error: any) => ![403, 404].includes(error?.response?.status) && count < (isTransientError(error) ? 6 : 2),
  });
}

/** Who's in a dare to everyone. The server leaves the photos out until you've posted your own. */
export function useOpenDarePeople(openDareId: number | null | undefined) {
  return useQuery({
    queryKey: queryKeys.dares.people(openDareId ?? 0),
    queryFn: () => dareService.getPeople(openDareId as number),
    enabled: !!openDareId,
    staleTime: 15_000,
    refetchOnWindowFocus: 'always',
    retry: (count, error: any) => ![403, 404].includes(error?.response?.status) && count < 2,
  });
}

/** Today's CirclePact dare (one shared dare everyone joins), or null when none is live. */
export function useTodaysDare(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.dares.today(),
    queryFn: () => dareService.getToday(),
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  });
}
