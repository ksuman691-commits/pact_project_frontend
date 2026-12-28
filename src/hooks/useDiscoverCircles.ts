import { useQuery } from '@tanstack/react-query';
import { circleService } from '@/services/api';

export const discoverKey = (q = '') => ['circles', 'discover', q.trim().toLowerCase()];

/** Open circles to join, for the "Find your people" sheet and the card that opens it. */
export function useDiscoverCircles(q = '', enabled = true) {
  return useQuery({
    queryKey: discoverKey(q),
    queryFn: () => circleService.discover(q),
    enabled,
    staleTime: 1000 * 60 * 2,
    placeholderData: (previous) => previous,
  });
}
