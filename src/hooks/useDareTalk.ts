'use client';

import { useQuery } from '@tanstack/react-query';
import { dareService } from '@/services/api';
import { queryKeys } from '@/lib/queryKeys';

/** What the two people in a dare said to each other. New messages also arrive over the notification stream. */
export function useDareTalk(dareId: number, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.dares.talk(dareId),
    queryFn: () => dareService.getTalk(dareId),
    enabled,
    staleTime: 5_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
    retry: (count, error: any) => ![403, 404].includes(error?.response?.status) && count < 3,
  });
}
